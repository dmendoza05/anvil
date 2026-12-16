import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeProfileDb, getDb, getDbPath, getProfileDb } from "./client.server";
import { listProfiles, MAIN_PROFILE_ID, profileDbPath, resetProfiles } from "./profiles.server";
import { USER_SETTING_KEYS } from "./app-settings.server";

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
    coverLetters: number;
    chats: number;
    chatMessages: number;
    skillNotes: number;
  };
  hasProfile: boolean;
  hasPendingImport: boolean;
  /** How many settings differ from the defaults, across every profile (Reset settings). */
  customSettings: number;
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
      coverLetters: count("SELECT count(*) AS n FROM applications WHERE json_extract(cover_letter, '$.letter') IS NOT NULL"),
      chats: count("SELECT count(*) AS n FROM chats"),
      chatMessages: count("SELECT count(*) AS n FROM chat_messages"),
      skillNotes: count("SELECT count(*) AS n FROM skill_notes"),
    },
    hasProfile: count("SELECT count(*) AS n FROM profile") > 0,
    hasPendingImport: count("SELECT count(*) AS n FROM resume_import") > 0,
    customSettings: countUserSettings(),
  };
}

const SETTINGS_IN = `key IN (${USER_SETTING_KEYS.map(() => "?").join(", ")})`;

/** The databases of the profiles that have one (it's made on first use: don't make one just to look). */
function existingProfileDbs() {
  return listProfiles()
    .filter((p) => fs.existsSync(profileDbPath(p.id)))
    .map((p) => getProfileDb(p.id));
}

/** How many settings the user changed from the defaults, in every profile. */
function countUserSettings(): number {
  return existingProfileDbs().reduce(
    (sum, db) => sum + (db.prepare(`SELECT count(*) AS n FROM app_settings WHERE ${SETTINGS_IN}`).get(...USER_SETTING_KEYS) as { n: number }).n,
    0,
  );
}

/**
 * Puts every setting the user picked (USER_SETTING_KEYS) back to its default,
 * in every profile. Data, API keys and browser preferences stay. Returns how
 * many it cleared.
 */
export function resetUserSettings(): number {
  return existingProfileDbs().reduce(
    (sum, db) => sum + Number(db.prepare(`DELETE FROM app_settings WHERE ${SETTINGS_IN}`).run(...USER_SETTING_KEYS).changes),
    0,
  );
}

/**
 * Whether the user has put anything into Anvil, in any profile: a resume,
 * applications, chats, skill notes or a resume import waiting to be turned into
 * the resume, or a profile of their own. False only for a fresh install or one
 * just reset with Delete everything: the only time onboarding (/welcome) runs.
 * The role picked in onboarding doesn't count, so onboarding can go on to its
 * next step.
 */
export function hasAnyUserData(): boolean {
  const profiles = listProfiles();
  if (profiles.length > 1) return true;
  return profiles.some((p) => {
    // A profile's database is made on first use: no file, nothing in it (and don't make one just to look).
    if (!fs.existsSync(profileDbPath(p.id))) return false;
    const row = getProfileDb(p.id)
      .prepare(
        `SELECT EXISTS (SELECT 1 FROM profile)
             OR EXISTS (SELECT 1 FROM applications)
             OR EXISTS (SELECT 1 FROM chats)
             OR EXISTS (SELECT 1 FROM skill_notes)
             OR EXISTS (SELECT 1 FROM resume_import) AS has`,
      )
      .get() as { has: number };
    return row.has === 1;
  });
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

/** Deletes archived applications for good, with their tailored resumes, cover letters and chats. */
export function deleteArchivedApplications(): number {
  return Number(getDb().prepare("DELETE FROM applications WHERE archived_at IS NOT NULL").run().changes);
}

/**
 * Starts Anvil over: deletes every profile but the main one (with its database
 * file), makes the main profile active and unnamed again, and empties its
 * database: resume, applications, chats, skill notes, About you, resume
 * activity and any pending import, and the role picked in onboarding. The main
 * database's schema and other app settings stay.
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
      DELETE FROM app_settings WHERE key IN ('target_role', 'base_cover_letter');
      DELETE FROM about_you;
    `);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
