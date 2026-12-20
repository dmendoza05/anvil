import type { DatabaseSync } from "node:sqlite";
import { sampleProfile } from "./sample-data.server";
import { localDayKey } from "../format-date";

/**
 * Schema migrations, applied in order. The database's `user_version` pragma
 * records how many have run. Never edit a migration once it has shipped:
 * append a new one instead, so existing databases upgrade cleanly.
 */
const migrations: Array<(db: DatabaseSync) => void> = [
  // 1: profile + applications
  (db) => {
    db.exec(`
      -- Your resume: one row, stored as a JSON document.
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
      -- or about the resume (NULL). session_id is Claude Code's own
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

  // 5: statuses become wip / pending / rejected (approved goes, declined is renamed)
  (db) => {
    // SQLite can't change a CHECK constraint in place, so the table is rebuilt.
    // Foreign keys are on and can't be turned off inside the migration's
    // transaction, so dropping the old table cascades to the chats about each
    // application: copy those aside first and put them back after.
    const seq = db.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'applications'").get() as
      | { seq: number }
      | undefined;
    db.exec(`
      CREATE TEMP TABLE saved_chats AS SELECT * FROM chats;
      CREATE TEMP TABLE saved_chat_messages AS SELECT * FROM chat_messages;
      CREATE TEMP TABLE saved_chat_permissions AS SELECT * FROM chat_permissions;

      CREATE TABLE applications_new (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        company         TEXT    NOT NULL,
        role            TEXT    NOT NULL,
        job_url         TEXT,
        job_description TEXT,
        status          TEXT    NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('wip', 'pending', 'rejected')),
        resume          TEXT    CHECK (resume IS NULL OR json_valid(resume)),
        created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        archived_at     TEXT
      );
      -- Approved has no counterpart, so those go back to pending.
      INSERT INTO applications_new
        (id, company, role, job_url, job_description, status, resume, created_at, updated_at, archived_at)
      SELECT id, company, role, job_url, job_description,
             CASE status WHEN 'declined' THEN 'rejected' WHEN 'approved' THEN 'pending' ELSE status END,
             resume, created_at, updated_at, archived_at
      FROM applications;

      -- Empty them all (chats about the resume aren't cascaded) so the
      -- copies go back in whole.
      DELETE FROM chats;
      DROP TABLE applications;
      ALTER TABLE applications_new RENAME TO applications;
      CREATE INDEX applications_status_idx ON applications (status);

      INSERT INTO chats SELECT * FROM temp.saved_chats;
      INSERT INTO chat_messages SELECT * FROM temp.saved_chat_messages;
      INSERT INTO chat_permissions SELECT * FROM temp.saved_chat_permissions;
      DROP TABLE temp.saved_chats;
      DROP TABLE temp.saved_chat_messages;
      DROP TABLE temp.saved_chat_permissions;
    `);
    // Keep ids of deleted applications from being handed out again.
    if (seq) {
      db.prepare("UPDATE sqlite_sequence SET seq = max(seq, ?) WHERE name = 'applications'").run(seq.seq);
    }
  },

  // 6: skill notes (the Skills page)
  (db) => {
    db.exec(`
      -- How good the user says they are at a skill or skill group (1-5) and what
      -- they did with it, in their words. Agents read these to pick the skills
      -- that fit a job. Kept apart from the profile so it never prints on a
      -- resume, and keyed by name: the skill's name in the profile's skill list,
      -- or the group's label.
      CREATE TABLE skill_notes (
        kind        TEXT    NOT NULL CHECK (kind IN ('group', 'skill')),
        name        TEXT    NOT NULL COLLATE NOCASE,
        rating      INTEGER CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
        explanation TEXT,
        updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        PRIMARY KEY (kind, name)
      );
    `);
  },

  // 7: resume activity (the dashboard calendar)
  (db) => {
    db.exec(`
      -- Which parts of the resume were changed on which day, for the
      -- dashboard calendar. One row per local day ("YYYY-MM-DD") and section;
      -- edits counts the saves that changed that section that day.
      CREATE TABLE profile_activity (
        day             TEXT    NOT NULL,
        section         TEXT    NOT NULL,
        edits           INTEGER NOT NULL DEFAULT 1,
        last_changed_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        PRIMARY KEY (day, section)
      );
    `);
  },

  // 8: app settings (timezone, the language AI agents write in)
  (db) => {
    db.exec(`
      -- Settings for this Anvil, kept with the data so the web app, Claude Code
      -- runs and the MCP server all see the same ones. One row per setting.
      CREATE TABLE app_settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  },

  // 9: when the user started the application, sent it, and heard back
  (db) => {
    db.exec(`
      -- Calendar days ("YYYY-MM-DD") the user gives, none in the future: when
      -- they started on the application, when they finished the resume or sent
      -- it, and when they got a response (a rejection or the next step).
      ALTER TABLE applications ADD COLUMN started_on   TEXT;
      ALTER TABLE applications ADD COLUMN submitted_on TEXT;
      ALTER TABLE applications ADD COLUMN responded_on TEXT;
    `);

    // Existing applications were started the day they were added, in Anvil's
    // timezone (the setting, else the zone the browser reported).
    const setting = (key: string) =>
      (db.prepare("SELECT value FROM app_settings WHERE key = ?").get(key) as { value: string } | undefined)?.value;
    let timeZone = setting("timezone") ?? setting("timezone_detected");
    try {
      new Intl.DateTimeFormat("en-US", { timeZone });
    } catch {
      timeZone = undefined;
    }
    const rows = db.prepare("SELECT id, created_at FROM applications").all() as { id: number; created_at: string }[];
    const update = db.prepare("UPDATE applications SET started_on = ? WHERE id = ?");
    for (const row of rows) update.run(localDayKey(new Date(row.created_at), timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone), row.id);
  },

  // 10: the job posting in parts, besides its description
  (db) => {
    db.exec(`
      -- What the posting says, split the way the Add application form asks for
      -- it. job_description keeps the rest (the role and company intro,
      -- benefits, salary). Matching reads them all together (jobPostingText).
      ALTER TABLE applications ADD COLUMN responsibilities TEXT;
      ALTER TABLE applications ADD COLUMN location         TEXT;
      ALTER TABLE applications ADD COLUMN work_type        TEXT;
      ALTER TABLE applications ADD COLUMN must_haves       TEXT;
      ALTER TABLE applications ADD COLUMN nice_to_haves    TEXT;
    `);
  },

  // 11: how long a chat's replies are, picked in its menu
  (db) => {
    db.exec(`
      -- 'short' or 'long'; NULL follows the chat settings (Short answers).
      ALTER TABLE chats ADD COLUMN reply_length TEXT;
    `);
  },

  // 12: Languages becomes a section of the user's own, like Certifications
  (db) => {
    // The resume and each tailored copy: the spoken languages, if any, move to
    // a "Languages" custom section, one entry each, after the user's own.
    const move = (json: string): string => {
      const resume = JSON.parse(json) as { languages?: unknown; customSections?: { id: string }[] };
      const languages = Array.isArray(resume.languages)
        ? resume.languages.filter((l): l is string => typeof l === "string" && l.trim() !== "")
        : [];
      delete resume.languages;
      if (languages.length > 0) {
        const sections = resume.customSections ?? [];
        const ids = new Set(sections.map((s) => s.id));
        let id = "languages";
        for (let n = 2; ids.has(id); n++) id = `languages-${n}`;
        resume.customSections = [...sections, { id, title: "Languages", entries: languages.map((title) => ({ title })) } as never];
      }
      return JSON.stringify(resume);
    };
    const profile = db.prepare("SELECT data FROM profile WHERE id = 1").get() as { data: string } | undefined;
    if (profile) db.prepare("UPDATE profile SET data = ? WHERE id = 1").run(move(profile.data));
    const tailored = db.prepare("SELECT id, resume FROM applications WHERE resume IS NOT NULL").all() as { id: number; resume: string }[];
    const update = db.prepare("UPDATE applications SET resume = ? WHERE id = ?");
    for (const row of tailored) update.run(move(row.resume), row.id);

    // The dashboard calendar's past Languages edits count as edits to the user's own sections.
    db.exec(`
      INSERT INTO profile_activity (day, section, edits, last_changed_at)
        SELECT day, 'custom', edits, last_changed_at FROM profile_activity WHERE section = 'languages' AND true
      ON CONFLICT (day, section) DO UPDATE SET
        edits = edits + excluded.edits,
        last_changed_at = max(last_changed_at, excluded.last_changed_at);
      DELETE FROM profile_activity WHERE section = 'languages';
    `);
  },

  // 13: cover letters. Safe to run again: early builds of this feature
  // numbered it 8 or 9, so a database from one may already have the
  // cover-letter tables but not app_settings (8 above). Add only what's missing.
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      -- What the user tells the cover-letter wizard about themselves (voice, why
      -- they're looking, a story), reused in every letter. One row, kept apart
      -- from the profile so it never prints on a resume.
      CREATE TABLE IF NOT EXISTS about_you (
        id         INTEGER PRIMARY KEY CHECK (id = 1),
        data       TEXT    NOT NULL CHECK (json_valid(data)),
        updated_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `);

    // The application's cover letter as a JSON document: the wizard's answers,
    // the letter, and what came with it (alternative openings, talking points).
    const hasCoverLetter = db
      .prepare("SELECT 1 FROM pragma_table_info('applications') WHERE name = 'cover_letter'")
      .get();
    if (!hasCoverLetter) {
      db.exec(`
        ALTER TABLE applications ADD COLUMN cover_letter TEXT
          CHECK (cover_letter IS NULL OR json_valid(cover_letter));
      `);
    }
  },

  // 14: cover-letter suggestions
  (db) => {
    db.exec(`
      -- Suggestions an agent wrote for the cover-letter questions (the job's
      -- duties, gaps, short labels, a career-change chip), with a fingerprint of
      -- the posting they came from. Kept apart from cover_letter, so starting a
      -- letter over doesn't throw them away. NULL: use the rule-based ones.
      ALTER TABLE applications ADD COLUMN cover_letter_hints TEXT
        CHECK (cover_letter_hints IS NULL OR json_valid(cover_letter_hints));
    `);
  },

  // 15: resume templates
  (db) => {
    db.exec(`
      -- The look the application's resume prints in (resume-templates.ts).
      -- NULL: the default, Classic.
      ALTER TABLE applications ADD COLUMN resume_template TEXT;
    `);
  },

  // 16: application history
  (db) => {
    db.exec(`
      -- What happened to each application and when (application-events.server.ts):
      -- added, status changed, archived, resume tailored... detail holds what
      -- changed, as JSON (application-history.ts). at is a timestamp, or a day
      -- ("2026-12-05") for an event worked out from a date the user gave.
      CREATE TABLE application_events (
        id             INTEGER PRIMARY KEY,
        application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
        kind           TEXT    NOT NULL,
        detail         TEXT    CHECK (detail IS NULL OR json_valid(detail)),
        at             TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        -- 1: worked out here, from the application's dates, not recorded as it happened.
        inferred       INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX application_events_application_idx ON application_events (application_id, at);
      CREATE INDEX application_events_kind_idx ON application_events (kind, at);
    `);

    // The history so far, from what each application already records: when it was
    // added, its sent and response dates (as the steps to its status), when it was
    // archived, and when its cover letter was written.
    const apps = db
      .prepare(
        "SELECT id, status, created_at, submitted_on, responded_on, archived_at, cover_letter FROM applications",
      )
      .all() as {
      id: number;
      status: "wip" | "pending" | "rejected";
      created_at: string;
      submitted_on: string | null;
      responded_on: string | null;
      archived_at: string | null;
      cover_letter: string | null;
    }[];
    const insert = db.prepare(
      "INSERT INTO application_events (application_id, kind, detail, at, inferred) VALUES (?, ?, ?, ?, ?)",
    );
    for (const app of apps) {
      const addedDay = app.created_at.slice(0, 10);
      // A day after the one it was added sorts after it; on the same day, the moment it was added stands in.
      const after = (day: string) => (day > addedDay ? day : app.created_at);
      const steps: { to: string; at: string }[] = [];
      if (app.status !== "wip" && app.submitted_on && app.submitted_on > addedDay) {
        steps.push({ to: "pending", at: app.submitted_on });
      }
      if (app.status === "rejected" && app.responded_on) steps.push({ to: "rejected", at: after(app.responded_on) });
      const first: string = steps.length === 0 ? app.status : steps[0].to === "pending" ? "wip" : "pending";
      insert.run(app.id, "created", JSON.stringify({ status: first }), app.created_at, steps.length > 0 ? 1 : 0);
      let from = first;
      for (const step of steps) {
        insert.run(app.id, "status", JSON.stringify({ from, to: step.to }), step.at, 1);
        from = step.to;
      }
      if (app.archived_at) insert.run(app.id, "archived", null, app.archived_at, 0);
      try {
        const generatedAt = app.cover_letter ? (JSON.parse(app.cover_letter).generatedAt as unknown) : null;
        if (typeof generatedAt === "string") insert.run(app.id, "cover-letter-written", null, generatedAt, 0);
      } catch {
        // A letter that doesn't parse just has no history entry.
      }
    }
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
