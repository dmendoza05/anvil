import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeProfileDb, getDb, getDbPath, getProfileDb } from "./client.server";
import { MAIN_PROFILE_ID, profileDbPath, resetProfiles } from "./profiles.server";

/**
 * What the Settings page's Storage section shows and does: how big the database
 * is and what's in it, backups, compacting, and deleting data in bulk.
 */

export type StorageStats = {
  path: string;
  /** Bytes of the database file, and of its write-ahead log (changes not yet merged into it). */
  databaseBytes: number;
  walBytes: number;
  counts: {
    applications: number;
    archivedApplications: number;
    tailoredResumes: number;
    chats: number;
    chatMessages: number;
    skillNotes: number;
  };
  hasProfile: boolean;
  hasPendingImport: boolean;
};

function fileSize(file: string): number {
  try {
    return fs.statSync(file).size;
  } catch {
    return 0;
  }
}

function count(sql: string): number {
  return (getDb().prepare(sql).get() as { n: number }).n;
}

export function getStorageStats(): StorageStats {
  const dbPath = getDbPath();
  return {
    path: dbPath,
    databaseBytes: fileSize(dbPath),
    walBytes: fileSize(`${dbPath}-wal`),
    counts: {
      applications: count("SELECT count(*) AS n FROM applications WHERE archived_at IS NULL"),
      archivedApplications: count("SELECT count(*) AS n FROM applications WHERE archived_at IS NOT NULL"),
      tailoredResumes: count("SELECT count(*) AS n FROM applications WHERE resume IS NOT NULL"),
      chats: count("SELECT count(*) AS n FROM chats"),
      chatMessages: count("SELECT count(*) AS n FROM chat_messages"),
      skillNotes: count("SELECT count(*) AS n FROM skill_notes"),
    },
    hasProfile: count("SELECT count(*) AS n FROM profile") > 0,
    hasPendingImport: count("SELECT count(*) AS n FROM resume_import") > 0,
  };
}

/**
 * A consistent copy of the whole database as one SQLite file, made while Anvil
 * keeps running (VACUUM INTO also leaves out free pages, so it's compact).
 * Opening it with Anvil (as data/anvil.sqlite) restores everything.
 */
export function backupDatabase(): Buffer {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "anvil-backup-"));
  const file = path.join(dir, "anvil.sqlite");
  try {
    getDb().prepare("VACUUM INTO ?").run(file);
    return fs.readFileSync(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Merges the write-ahead log into the database and rebuilds it without the
 * space deleted rows left behind. Returns how many bytes it saved.
 */
export function compactDatabase(): number {
  const dbPath = getDbPath();
  const before = fileSize(dbPath) + fileSize(`${dbPath}-wal`);
  const db = getDb();
  db.exec("VACUUM");
  // TRUNCATE empties the log file; it can't if another process (the MCP server) is reading, which is fine.
  db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  const after = fileSize(dbPath) + fileSize(`${dbPath}-wal`);
  return Math.max(0, before - after);
}

/** Deletes every chat with Claude Code, with its messages and permission requests. */
export function deleteAllChats(): number {
  return Number(getDb().prepare("DELETE FROM chats").run().changes);
}

/** Deletes archived applications for good, with their tailored resumes and chats. */
export function deleteArchivedApplications(): number {
  return Number(getDb().prepare("DELETE FROM applications WHERE archived_at IS NOT NULL").run().changes);
}

/**
 * Starts Anvil over: deletes every profile but the main one (with its database
 * file), makes the main profile active and unnamed again, and empties its
 * database: resume, applications, chats, skill notes, resume activity and
 * any pending import, and the role picked in onboarding. The main database's
 * schema and other app settings stay.
 */
export function deleteAllData() {
  for (const profile of resetProfiles()) {
    closeProfileDb(profile.id);
    const file = profileDbPath(profile.id);
    for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
  }

  const db = getProfileDb(MAIN_PROFILE_ID);
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`
      DELETE FROM chats;
      DELETE FROM applications;
      DELETE FROM profile;
      DELETE FROM resume_import;
      DELETE FROM skill_notes;
      DELETE FROM profile_activity;
      DELETE FROM app_settings WHERE key = 'target_role';
    `);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
