import type { DatabaseSync } from "node:sqlite";
import { sampleProfile } from "./sample-data.server";

/**
 * Schema migrations, applied in order. The database's `user_version` pragma
 * records how many have run. Never edit a migration once it has shipped:
 * append a new one instead, so existing databases upgrade cleanly.
 */
const migrations: Array<(db: DatabaseSync) => void> = [
  // 1: profile + applications
  (db) => {
    db.exec(`
      -- Your master resume: one row, stored as a JSON document.
      CREATE TABLE profile (
        id         INTEGER PRIMARY KEY CHECK (id = 1),
        data       TEXT    NOT NULL CHECK (json_valid(data)),
        updated_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      -- A job you are applying to, plus the resume tailored for it.
      CREATE TABLE applications (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        company         TEXT    NOT NULL,
        role            TEXT    NOT NULL,
        job_url         TEXT,
        job_description TEXT,
        status          TEXT    NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('pending', 'approved', 'declined')),
        resume          TEXT    CHECK (resume IS NULL OR json_valid(resume)),
        created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX applications_status_idx ON applications (status);
    `);
  },

  // 2: resume imports; new users start with no profile (first-time experience)
  (db) => {
    db.exec(`
      -- Text pulled from an uploaded resume or an online profile, waiting to be
      -- turned into the profile (by hand, or by Claude Code). At most one.
      CREATE TABLE resume_import (
        id          INTEGER PRIMARY KEY CHECK (id = 1),
        source      TEXT    NOT NULL CHECK (source IN ('file', 'url')),
        source_name TEXT    NOT NULL,
        text        TEXT    NOT NULL,
        created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `);

    // Early databases were seeded with a sample profile. Remove it if nobody
    // edited it, so those users get the first-time experience too.
    db.prepare("DELETE FROM profile WHERE id = 1 AND data = ?").run(
      JSON.stringify(sampleProfile),
    );
  },

  // 3: archived applications
  (db) => {
    db.exec(`
      -- When the application was archived: hidden from the lists, the dashboard
      -- and the agents, but kept with its status, details and tailored resume.
      ALTER TABLE applications ADD COLUMN archived_at TEXT;
    `);
  },
];

/** How many migrations this version of the code knows about. */
export const LATEST_SCHEMA_VERSION = migrations.length;

function schemaVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  return row.user_version;
}

/**
 * Bring the database up to date. Safe to run from several processes at once
 * (the web app and the MCP server): each step takes the write lock first and
 * re-reads the version, so a migration never runs twice.
 */
export function migrate(db: DatabaseSync) {
  if (schemaVersion(db) === migrations.length) return;

  for (;;) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const version = schemaVersion(db);
      if (version > migrations.length) {
        throw new Error(
          `Database schema version ${version} is newer than this app (${migrations.length}). Update Anvil.`,
        );
      }
      if (version === migrations.length) {
        db.exec("COMMIT");
        return;
      }
      migrations[version](db);
      db.exec(`PRAGMA user_version = ${version + 1}`);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}
