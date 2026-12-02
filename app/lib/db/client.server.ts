import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LATEST_SCHEMA_VERSION, migrate } from "./migrations.server";

/**
 * Anvil stores everything in one SQLite file, using the SQLite engine that
 * ships with Node (no database server, no native addon to compile).
 *
 * Location: $DATA_DIR/anvil.sqlite, where DATA_DIR defaults to ./data.
 * The data/ folder is gitignored, so your data never ends up in the repo.
 */
export function getDbPath(): string {
  const dir = path.resolve(process.env.DATA_DIR ?? "data");
  const current = path.join(dir, "anvil.sqlite");
  // Before the rename to Anvil the file was jobfit.sqlite. Keep using it where
  // it exists: moving a SQLite file that another process (the dev server, the
  // MCP server) may have open risks corrupting it.
  const legacy = path.join(dir, "jobfit.sqlite");
  return !existsSync(current) && existsSync(legacy) ? legacy : current;
}

function open(): DatabaseSync {
  const dbPath = getDbPath();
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

// Reuse one connection across dev-server hot reloads. A reload can bring in new
// migrations, so remember which schema version the connection was migrated to
// and migrate again when the code knows about a newer one.
const globalForDb = globalThis as unknown as {
  __anvilDb?: DatabaseSync;
  __anvilDbSchema?: number;
};

export function getDb(): DatabaseSync {
  if (!globalForDb.__anvilDb) {
    globalForDb.__anvilDb = open();
  } else if (globalForDb.__anvilDbSchema !== LATEST_SCHEMA_VERSION) {
    migrate(globalForDb.__anvilDb);
  }
  globalForDb.__anvilDbSchema = LATEST_SCHEMA_VERSION;
  return globalForDb.__anvilDb;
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
