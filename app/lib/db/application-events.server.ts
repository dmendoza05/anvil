import { getTimeZone } from "./app-settings.server";
import { getDb } from "./client.server";
import { localDayKey } from "../format-date";
import type {
  ApplicationEvent,
  ApplicationEventDetail,
  ApplicationEventKind,
} from "../application-history";

// An application's history: one row per thing that happened to it (added, status
// changed, archived, resume tailored...). The functions in applications.server.ts
// and cover-letters.server.ts record them as they change an application, so a change
// from the app, an agent or the MCP tools is recorded the same way. Rows go when
// their application is deleted.

type Row = {
  id: number;
  application_id: number;
  kind: ApplicationEventKind;
  detail: string | null;
  at: string;
  inferred: number;
};

function fromRow(row: Row): ApplicationEvent {
  return {
    id: row.id,
    applicationId: row.application_id,
    kind: row.kind,
    detail: row.detail ? JSON.parse(row.detail) : null,
    at: row.at,
    inferred: row.inferred === 1,
  } as ApplicationEvent;
}

/** Record that something happened to an application, now. */
export function recordApplicationEvent<K extends ApplicationEventKind>(
  applicationId: number,
  kind: K,
  ...[detail]: ApplicationEventDetail[K] extends null ? [] : [ApplicationEventDetail[K]]
): void {
  getDb()
    .prepare("INSERT INTO application_events (application_id, kind, detail) VALUES (?, ?, ?)")
    .run(applicationId, kind, detail === undefined ? null : JSON.stringify(detail));
}

/**
 * Record an edit, adding up the edits of one day in one event: every change on
 * the Resume tab saves, and a row each would bury the rest of the history.
 */
export function recordApplicationEdit(applicationId: number, kind: "resume-edited" | "cover-letter-edited"): void {
  const db = getDb();
  const last = db
    .prepare("SELECT * FROM application_events WHERE application_id = ? ORDER BY at DESC, id DESC LIMIT 1")
    .get(applicationId) as Row | undefined;
  const timeZone = getTimeZone();
  const today = localDayKey(new Date(), timeZone);
  if (last && last.kind === kind && localDayKey(new Date(last.at), timeZone) === today) {
    const count = ((last.detail ? JSON.parse(last.detail).count : 1) as number) + 1;
    db.prepare(
      "UPDATE application_events SET detail = ?, at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
    ).run(JSON.stringify({ count }), last.id);
    return;
  }
  recordApplicationEvent(applicationId, kind, { count: 1 });
}

/** One application's history, newest first. */
export function listApplicationHistory(applicationId: number): ApplicationEvent[] {
  return (
    getDb()
      .prepare("SELECT * FROM application_events WHERE application_id = ? ORDER BY at DESC, id DESC")
      .all(applicationId) as Row[]
  ).map(fromRow);
}

/**
 * Every application's events, oldest first, for a dashboard: optionally only some
 * kinds, and only from a day on ("2026-12-01").
 */
export function listApplicationEvents({
  kinds,
  since,
}: { kinds?: ApplicationEventKind[]; since?: string } = {}): ApplicationEvent[] {
  const where: string[] = [];
  const args: string[] = [];
  if (kinds?.length) {
    where.push(`kind IN (${kinds.map(() => "?").join(", ")})`);
    args.push(...kinds);
  }
  if (since) {
    where.push("at >= ?");
    args.push(since);
  }
  const sql = `SELECT * FROM application_events ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY at, id`;
  return (getDb().prepare(sql).all(...args) as Row[]).map(fromRow);
}
