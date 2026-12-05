import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LATEST_SCHEMA_VERSION, migrate } from "./migrations.server";
import { getActiveProfileId, profileDbPath } from "./profiles.server";

/**
 * Anvil stores everything in one SQLite file, using the SQLite engine that
 * ships with Node (no database server, no native addon to compile).
 *
 * Each profile has its own file (see profiles.server.ts): the main one is
 * $DATA_DIR/anvil.sqlite, where DATA_DIR defaults to ./data. The data/ folder
 * is gitignored, so your data never ends up in the repo.
 */
export function getDbPath(): string {
  return profileDbPath(getActiveProfileId());
}

function open(dbPath: string): DatabaseSync {
  mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);
  migrate(db);
  return db;
}

// Reuse one connection per profile across dev-server hot reloads. A reload can
// bring in new migrations, so remember which schema version each connection was
// migrated to and migrate again when the code knows about a newer one.
const globalForDb = globalThis as unknown as {
  __anvilDbs?: Map<string, { db: DatabaseSync; schema: number }>;
};

/** The database of a profile, opened (and migrated) on first use. */
export function getProfileDb(profileId: string): DatabaseSync {
  const dbs = (globalForDb.__anvilDbs ??= new Map());
  const dbPath = profileDbPath(profileId);
  const entry = dbs.get(dbPath);
  if (!entry) {
    const db = open(dbPath);
    dbs.set(dbPath, { db, schema: LATEST_SCHEMA_VERSION });
    return db;
  }
  if (entry.schema !== LATEST_SCHEMA_VERSION) {
    migrate(entry.db);
    entry.schema = LATEST_SCHEMA_VERSION;
  }
  return entry.db;
}

/** Closes a profile's connection, if open, so its file can be deleted. The next getProfileDb opens it again. */
export function closeProfileDb(profileId: string) {
  const dbs = globalForDb.__anvilDbs;
  const dbPath = profileDbPath(profileId);
  const entry = dbs?.get(dbPath);
  if (!entry) return;
  entry.db.close();
  dbs!.delete(dbPath);
}

/** The active profile's database. */
export function getDb(): DatabaseSync {
  return getProfileDb(getActiveProfileId());
}

/** Run `fn` inside a transaction; rolls back if it throws. */
export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
