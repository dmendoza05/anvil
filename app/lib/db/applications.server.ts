import { getDb } from "./client.server";
import type { Profile } from "./profile.server";
import { parseProfile } from "./profile.server";
import {
  optionalString,
  optionalUrl,
  requireString,
  ValidationError,
} from "./validate.server";

import { APPLICATION_STATUSES, type ApplicationStatus } from "../application-status";

export { APPLICATION_STATUSES, type ApplicationStatus };

export type Application = {
  id: number;
  company: string;
  role: string;
  jobUrl: string | null;
  jobDescription: string | null;
  status: ApplicationStatus;
  /** The resume tailored for this job, if one has been made. */
  resume: Profile | null;
  createdAt: string;
  updatedAt: string;
  /** When it was archived, or null while it's active. */
  archivedAt: string | null;
};

export type ApplicationInput = {
  company: string;
  role: string;
  jobUrl?: string | null;
  jobDescription?: string | null;
  status?: ApplicationStatus;
};

type Row = {
  id: number;
  company: string;
  role: string;
  job_url: string | null;
  job_description: string | null;
  status: ApplicationStatus;
  resume: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

function fromRow(row: Row): Application {
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    jobUrl: row.job_url,
    jobDescription: row.job_description,
    status: row.status,
    resume: row.resume ? (JSON.parse(row.resume) as Profile) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
  };
}

export function parseStatus(value: unknown): ApplicationStatus {
  if (APPLICATION_STATUSES.includes(value as ApplicationStatus)) {
    return value as ApplicationStatus;
  }
  throw new ValidationError(`Status must be one of: ${APPLICATION_STATUSES.join(", ")}.`);
}

export function parseApplicationInput(input: Record<string, unknown>): ApplicationInput {
  return {
    company: requireString(input.company, "Company", 200),
    role: requireString(input.role, "Role", 200),
    jobUrl: optionalUrl(input.jobUrl, "Job URL"),
    jobDescription: optionalString(input.jobDescription, "Job description", 50_000),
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
      `INSERT INTO applications (company, role, job_url, job_description, status)
       VALUES (?, ?, ?, ?, ?) RETURNING *`,
    )
    .get(a.company, a.role, a.jobUrl ?? null, a.jobDescription ?? null, a.status ?? "pending") as Row;
  return fromRow(row);
}

export function updateApplication(id: number, input: Record<string, unknown>): Application | null {
  const a = parseApplicationInput(input);
  const row = getDb()
    .prepare(
      `UPDATE applications SET
         company = ?, role = ?, job_url = ?, job_description = ?, status = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? RETURNING *`,
    )
    .get(a.company, a.role, a.jobUrl ?? null, a.jobDescription ?? null, a.status ?? "pending", id) as
    | Row
    | undefined;
  return row ? fromRow(row) : null;
}

export function setApplicationStatus(id: number, status: unknown): boolean {
  const result = getDb()
    .prepare(
      `UPDATE applications SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    )
    .run(parseStatus(status), id);
  return Number(result.changes) > 0;
}

export function saveTailoredResume(id: number, resume: unknown): boolean {
  const result = getDb()
    .prepare(
      `UPDATE applications SET resume = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    )
    .run(JSON.stringify(parseProfile(resume)), id);
  return Number(result.changes) > 0;
}

/** Drop the tailored resume, so the application is scored against the master resume again. */
export function clearTailoredResume(id: number): boolean {
  const result = getDb()
    .prepare(
      `UPDATE applications SET resume = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    )
    .run(id);
  return Number(result.changes) > 0;
}

/** Archive an application, or bring it back. Leaves its updated_at alone: archiving doesn't change it. */
export function setApplicationArchived(id: number, archived: boolean): boolean {
  const result = getDb()
    .prepare(
      archived
        ? "UPDATE applications SET archived_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND archived_at IS NULL"
        : "UPDATE applications SET archived_at = NULL WHERE id = ?",
    )
    .run(id);
  return Number(result.changes) > 0;
}

export function deleteApplication(id: number): boolean {
  const result = getDb().prepare("DELETE FROM applications WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}
