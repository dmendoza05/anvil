import { getTimeZone } from "./app-settings.server";
import { getDb } from "./client.server";
import type { Profile } from "./profile.server";
import { parseProfile } from "./profile.server";
import { readCoverLetter } from "./cover-letters.server";
import { recordApplicationEdit, recordApplicationEvent } from "./application-events.server";
import { DETAIL_FIELD_LABELS, type DetailField } from "../application-history";
import type { CoverLetter } from "../cover-letter";
import {
  optionalString,
  optionalUrl,
  requireString,
  ValidationError,
} from "./validate.server";

import { APPLICATION_STATUSES, type ApplicationStatus } from "../application-status";
import { localDayKey } from "../format-date";
import { POSTING_FIELDS, type JobPostingParts } from "../job-posting";
import { DEFAULT_RESUME_TEMPLATE, isResumeTemplate, RESUME_TEMPLATES, type ResumeTemplate } from "../resume-templates";

export { APPLICATION_STATUSES, type ApplicationStatus };

/** The posting is kept in parts (job-posting.ts): jobDescription is its "Description". */
export type Application = JobPostingParts & {
  id: number;
  company: string;
  role: string;
  jobUrl: string | null;
  status: ApplicationStatus;
  /** The resume tailored for this job, if one has been made. */
  resume: Profile | null;
  /** The look its resume prints in, chosen on the Resume tab's Style sub-tab. */
  resumeTemplate: ResumeTemplate;
  /** The cover letter and the wizard's answers, once the user has started one. */
  coverLetter: CoverLetter | null;
  createdAt: string;
  updatedAt: string;
  /** When it was archived, or null while it's active. */
  archivedAt: string | null;
  /** The day ("YYYY-MM-DD") the user started on it: the day it was added unless they said otherwise. */
  startedOn: string;
  /** The day they finished the resume or sent the application, if they said. */
  submittedOn: string | null;
  /** The day they heard back (a rejection or the next step), if they said. */
  respondedOn: string | null;
};

export type ApplicationInput = Partial<JobPostingParts> & {
  company: string;
  role: string;
  jobUrl?: string | null;
  status?: ApplicationStatus;
  /** Null: today when creating, unchanged when updating. */
  startedOn?: string | null;
  submittedOn?: string | null;
  respondedOn?: string | null;
};

type Row = {
  id: number;
  company: string;
  role: string;
  job_url: string | null;
  job_description: string | null;
  status: ApplicationStatus;
  resume: string | null;
  resume_template: string | null;
  cover_letter: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  started_on: string | null;
  submitted_on: string | null;
  responded_on: string | null;
  responsibilities: string | null;
  location: string | null;
  work_type: string | null;
  must_haves: string | null;
  nice_to_haves: string | null;
};

function fromRow(row: Row): Application {
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    jobUrl: row.job_url,
    jobDescription: row.job_description,
    responsibilities: row.responsibilities,
    location: row.location,
    workType: row.work_type,
    mustHaves: row.must_haves,
    niceToHaves: row.nice_to_haves,
    status: row.status,
    resume: row.resume ? (JSON.parse(row.resume) as Profile) : null,
    resumeTemplate: isResumeTemplate(row.resume_template) ? row.resume_template : DEFAULT_RESUME_TEMPLATE,
    coverLetter: row.cover_letter ? readCoverLetter(row.cover_letter) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
    startedOn: row.started_on ?? localDayKey(new Date(row.created_at), getTimeZone()),
    submittedOn: row.submitted_on,
    respondedOn: row.responded_on,
  };
}

export function parseStatus(value: unknown): ApplicationStatus {
  if (APPLICATION_STATUSES.includes(value as ApplicationStatus)) {
    return value as ApplicationStatus;
  }
  throw new ValidationError(`Status must be one of: ${APPLICATION_STATUSES.join(", ")}.`);
}

/** Today, in Anvil's timezone, as "YYYY-MM-DD". */
function today(): string {
  return localDayKey(new Date(), getTimeZone());
}

/** A calendar day the user gives: "YYYY-MM-DD", real, and not in the future. */
function optionalDay(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  const date = match && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  if (!match || !date || date.toISOString().slice(0, 10) !== value) {
    throw new ValidationError(`${field} must be a date like 2026-12-05.`);
  }
  if (value > today()) throw new ValidationError(`${field} can't be in the future.`);
  return value as string;
}

/**
 * The three dates, checked against each other: sent on or after starting, the
 * response on or after sending (or starting, if no send date was given).
 */
function parseDates(input: Record<string, unknown>) {
  const startedOn = optionalDay(input.startedOn, "Start date");
  const submittedOn = optionalDay(input.submittedOn, "Sent date");
  const respondedOn = optionalDay(input.respondedOn, "Response date");
  if (startedOn && submittedOn && submittedOn < startedOn) {
    throw new ValidationError("The sent date can't be before the start date.");
  }
  const before = submittedOn ?? startedOn;
  if (before && respondedOn && respondedOn < before) {
    throw new ValidationError(
      `The response date can't be before the ${submittedOn ? "sent" : "start"} date.`,
    );
  }
  return { startedOn, submittedOn, respondedOn };
}

function parsePosting(input: Record<string, unknown>): JobPostingParts {
  const part = (key: keyof JobPostingParts) =>
    optionalString(input[key], POSTING_FIELDS[key].label, POSTING_FIELDS[key].max);
  return {
    jobDescription: part("jobDescription"),
    responsibilities: part("responsibilities"),
    location: part("location"),
    workType: part("workType"),
    mustHaves: part("mustHaves"),
    niceToHaves: part("niceToHaves"),
  };
}

export function parseApplicationInput(input: Record<string, unknown>): ApplicationInput {
  return {
    ...parseDates(input),
    company: requireString(input.company, "Company", 200),
    role: requireString(input.role, "Role", 200),
    jobUrl: optionalUrl(input.jobUrl, "Job URL"),
    ...parsePosting(input),
    status: input.status === undefined || input.status === "" ? "pending" : parseStatus(input.status),
  };
}

/**
 * Applications, newest first, optionally of one status. Archived ones are left
 * out unless `archived` asks for them: "only" lists just those, "include" lists everything.
 */
export function listApplications(
  status?: ApplicationStatus,
  { archived = "exclude" }: { archived?: "exclude" | "only" | "include" } = {},
): Application[] {
  const where: string[] = [];
  const args: string[] = [];
  if (status) {
    where.push("status = ?");
    args.push(status);
  }
  if (archived === "exclude") where.push("archived_at IS NULL");
  if (archived === "only") where.push("archived_at IS NOT NULL");
  const sql = `SELECT * FROM applications ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY ${archived === "only" ? "archived_at" : "created_at"} DESC`;
  return (getDb().prepare(sql).all(...args) as Row[]).map(fromRow);
}

export function getApplication(id: number): Application | null {
  const row = getDb().prepare("SELECT * FROM applications WHERE id = ?").get(id) as Row | undefined;
  return row ? fromRow(row) : null;
}

export function createApplication(input: Record<string, unknown>): Application {
  const a = parseApplicationInput(input);
  const row = getDb()
    .prepare(
      `INSERT INTO applications
         (company, role, job_url, job_description, status, started_on, submitted_on, responded_on,
          responsibilities, location, work_type, must_haves, nice_to_haves)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    )
    .get(
      a.company,
      a.role,
      a.jobUrl ?? null,
      a.jobDescription ?? null,
      a.status ?? "pending",
      a.startedOn ?? today(),
      a.submittedOn ?? null,
      a.respondedOn ?? null,
      ...postingArgs(a),
    ) as Row;
  recordApplicationEvent(row.id, "created", { status: row.status });
  return fromRow(row);
}

export function updateApplication(id: number, input: Record<string, unknown>): Application | null {
  const a = parseApplicationInput(input);
  const before = getApplication(id);
  const row = getDb()
    .prepare(
      `UPDATE applications SET
         company = ?, role = ?, job_url = ?, job_description = ?, status = ?,
         started_on = coalesce(?, started_on), submitted_on = ?, responded_on = ?,
         responsibilities = ?, location = ?, work_type = ?, must_haves = ?, nice_to_haves = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? RETURNING *`,
    )
    .get(
      a.company,
      a.role,
      a.jobUrl ?? null,
      a.jobDescription ?? null,
      a.status ?? "pending",
      a.startedOn ?? null,
      a.submittedOn ?? null,
      a.respondedOn ?? null,
      ...postingArgs(a),
      id,
    ) as
    | Row
    | undefined;
  if (!row) return null;
  const after = fromRow(row);
  if (before) recordUpdate(before, after);
  return after;
}

/** The history entries for an edit of the job details: its status, and which other fields changed. */
function recordUpdate(before: Application, after: Application) {
  if (before.status !== after.status) {
    recordApplicationEvent(after.id, "status", { from: before.status, to: after.status });
  }
  const fields = (Object.keys(DETAIL_FIELD_LABELS) as DetailField[]).filter(
    (f) => (before[f] ?? null) !== (after[f] ?? null),
  );
  if (fields.length > 0) recordApplicationEvent(after.id, "details", { fields });
}

/** An application's status, or null when there's no such application. */
function currentStatus(id: number): ApplicationStatus | null {
  const row = getDb().prepare("SELECT status FROM applications WHERE id = ?").get(id) as
    | { status: ApplicationStatus }
    | undefined;
  return row?.status ?? null;
}

/** The posting's parts besides the description, in the column order the statements above use. */
function postingArgs(a: ApplicationInput) {
  return [a.responsibilities ?? null, a.location ?? null, a.workType ?? null, a.mustHaves ?? null, a.niceToHaves ?? null];
}

export function setApplicationStatus(id: number, status: unknown): boolean {
  const next = parseStatus(status);
  const from = currentStatus(id);
  const result = getDb()
    .prepare(
      `UPDATE applications SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    )
    .run(next, id);
  if (from && from !== next) recordApplicationEvent(id, "status", { from, to: next });
  return Number(result.changes) > 0;
}

/**
 * The user sent it: Pending, with today as the sent date unless they gave one
 * (follow-ups count from it).
 */
export function markApplicationSent(id: number): boolean {
  const result = getDb()
    .prepare(
      `UPDATE applications SET status = 'pending', submitted_on = coalesce(submitted_on, ?),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? AND status = 'wip'`,
    )
    .run(today(), id);
  const sent = Number(result.changes) > 0;
  if (sent) recordApplicationEvent(id, "status", { from: "wip", to: "pending" });
  return sent;
}

export function saveTailoredResume(id: number, resume: unknown): boolean {
  const had = getDb().prepare("SELECT resume IS NOT NULL AS had FROM applications WHERE id = ?").get(id) as
    | { had: number }
    | undefined;
  const result = getDb()
    .prepare(
      `UPDATE applications SET resume = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    )
    .run(JSON.stringify(parseProfile(resume)), id);
  const saved = Number(result.changes) > 0;
  if (saved && had) {
    if (had.had) recordApplicationEdit(id, "resume-edited");
    else recordApplicationEvent(id, "resume-tailored");
  }
  return saved;
}

/** Choose the look the application's resume prints in. */
export function setResumeTemplate(id: number, template: unknown): boolean {
  if (!isResumeTemplate(template)) {
    throw new ValidationError(`Template must be one of: ${RESUME_TEMPLATES.join(", ")}.`);
  }
  const before = getApplication(id)?.resumeTemplate;
  const result = getDb()
    .prepare(
      `UPDATE applications SET resume_template = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    )
    .run(template, id);
  if (before && before !== template) recordApplicationEvent(id, "template", { from: before, to: template });
  return Number(result.changes) > 0;
}

/** Drop the tailored resume, so the application is scored against the resume again. */
export function clearTailoredResume(id: number): boolean {
  const result = getDb()
    .prepare(
      `UPDATE applications SET resume = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? AND resume IS NOT NULL`,
    )
    .run(id);
  const cleared = Number(result.changes) > 0;
  if (cleared) recordApplicationEvent(id, "resume-reset");
  return cleared;
}

/** Archive an application, or bring it back. Leaves its updated_at alone: archiving doesn't change it. */
export function setApplicationArchived(id: number, archived: boolean): boolean {
  const result = getDb()
    .prepare(
      archived
        ? "UPDATE applications SET archived_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND archived_at IS NULL"
        : "UPDATE applications SET archived_at = NULL WHERE id = ? AND archived_at IS NOT NULL",
    )
    .run(id);
  const changed = Number(result.changes) > 0;
  if (changed) recordApplicationEvent(id, archived ? "archived" : "unarchived");
  return changed;
}

export function deleteApplication(id: number): boolean {
  const result = getDb().prepare("DELETE FROM applications WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}
