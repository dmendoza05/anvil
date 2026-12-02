import { getDb } from "./client.server";
import { requireString, ValidationError } from "./validate.server";

export type ResumeImportSource = "file" | "url";

export type ResumeImport = {
  source: ResumeImportSource;
  /** File name or URL the text came from. */
  sourceName: string;
  text: string;
  createdAt: string;
};

type Row = { source: ResumeImportSource; source_name: string; text: string; created_at: string };

export const MAX_IMPORT_TEXT = 100_000;

export function getResumeImport(): ResumeImport | null {
  const row = getDb().prepare("SELECT * FROM resume_import WHERE id = 1").get() as Row | undefined;
  return row
    ? { source: row.source, sourceName: row.source_name, text: row.text, createdAt: row.created_at }
    : null;
}

/** Store imported resume text, replacing any earlier import. */
export function saveResumeImport(input: { source: ResumeImportSource; sourceName: string; text: string }) {
  if (input.source !== "file" && input.source !== "url") {
    throw new ValidationError("Unknown import source.");
  }
  const sourceName = requireString(input.sourceName, "Source", 2000);
  const text = requireString(input.text, "Resume text", MAX_IMPORT_TEXT);
  getDb()
    .prepare(
      `INSERT INTO resume_import (id, source, source_name, text) VALUES (1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         source = excluded.source, source_name = excluded.source_name, text = excluded.text,
         created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    )
    .run(input.source, sourceName, text);
}

export function clearResumeImport(): boolean {
  return Number(getDb().prepare("DELETE FROM resume_import WHERE id = 1").run().changes) > 0;
}
