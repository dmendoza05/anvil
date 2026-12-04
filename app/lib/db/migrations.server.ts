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

  // 4: chats with Claude Code in the app
  (db) => {
    db.exec(`
      -- A conversation with Claude Code, about one application (application_id)
      -- or about the master resume (NULL). session_id is Claude Code's own
      -- session, resumed for every message so Claude remembers the conversation.
      CREATE TABLE chats (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        application_id INTEGER REFERENCES applications (id) ON DELETE CASCADE,
        session_id     TEXT    NOT NULL UNIQUE,
        -- Tools the user chose "Allow for this chat" for, as a JSON array.
        allowed_tools  TEXT    NOT NULL DEFAULT '[]' CHECK (json_valid(allowed_tools)),
        created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX chats_application_idx ON chats (application_id);

      CREATE TABLE chat_messages (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id    INTEGER NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        role       TEXT    NOT NULL CHECK (role IN ('user', 'assistant')),
        text       TEXT    NOT NULL DEFAULT '',
        status     TEXT    NOT NULL DEFAULT 'done'
                           CHECK (status IN ('running', 'done', 'failed', 'stopped')),
        -- What Claude did while answering, as a JSON array of short labels.
        steps      TEXT    NOT NULL DEFAULT '[]' CHECK (json_valid(steps)),
        created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX chat_messages_chat_idx ON chat_messages (chat_id);

      -- Claude asking to use a tool that changes something. The MCP server
      -- writes the request and waits; the app shows it and records the answer.
      CREATE TABLE chat_permissions (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id    INTEGER NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        tool_name  TEXT    NOT NULL,
        input      TEXT    NOT NULL CHECK (json_valid(input)),
        decision   TEXT    NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending', 'allow', 'deny')),
        created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        decided_at TEXT
      );
      CREATE INDEX chat_permissions_chat_idx ON chat_permissions (chat_id, decision);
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
