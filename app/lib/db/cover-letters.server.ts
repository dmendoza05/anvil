import { createHash } from "node:crypto";

import { z } from "zod";

import { getDb, transaction } from "./client.server";
import { ValidationError } from "./validate.server";
import {
  aboutYouSchema,
  baseLetterSchema,
  type BaseDraft,
  type BaseLetter,
  type DraftPiece,
  COVER_LETTER_LIMITS,
  coverLetterAnswersSchema,
  EMPTY_ANSWERS,
  generatedLetterSchema,
  parseAnswers,
  type AboutYou,
  type CoverLetter,
  type CoverLetterAnswers,
  type GeneratedLetter,
} from "../cover-letter";
import { coverLetterHintsSchema, postingHash, ruleHints, type CoverLetterHints } from "../cover-letter-hints";
import { splitLetter } from "../cover-letter-check";
import { jobPostingText } from "../job-posting";
import { getApplication } from "./applications.server";
import { getProfile, type Profile } from "./profile.server";
import { recordApplicationEdit, recordApplicationEvent } from "./application-events.server";

/**
 * Cover letters (one per application, in applications.cover_letter) and the
 * About you answers they share (the about_you table). See app/lib/cover-letter.ts
 * for the shapes.
 */

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

function parse<T>(schema: z.ZodType<T>, value: unknown, what: string): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError(`Invalid ${what}: ${z.prettifyError(result.error)}`);
  return result.data;
}

/** Reads a stored cover letter. Lenient: a field that no longer validates falls back to its default. */
export function readCoverLetter(json: string): CoverLetter {
  const raw = JSON.parse(json) as Partial<CoverLetter>;
  const answers = parseAnswers(raw.answers ?? {});
  const about = raw.aboutYou ? aboutYouSchema.safeParse(raw.aboutYou) : null;
  return {
    answers: answers ?? EMPTY_ANSWERS,
    letter: typeof raw.letter === "string" ? raw.letter : null,
    approach: raw.approach ?? null,
    alternatives: Array.isArray(raw.alternatives) ? raw.alternatives : [],
    talkingPoints: Array.isArray(raw.talkingPoints) ? raw.talkingPoints : [],
    aboutYou: about?.success ? about.data : null,
    generatedAt: raw.generatedAt ?? null,
    editedAt: raw.editedAt ?? null,
  };
}

const EMPTY_LETTER: CoverLetter = {
  answers: EMPTY_ANSWERS,
  letter: null,
  approach: null,
  alternatives: [],
  talkingPoints: [],
  aboutYou: null,
  generatedAt: null,
  editedAt: null,
};

/**
 * Changes an application's cover letter in one transaction, so a save from the
 * app and one from an agent can't lose each other's changes. Returns the
 * result, or null when there's no such application. `event` is what the
 * application's history records for the change (the first save also records
 * that the letter was started).
 */
function updateCoverLetter(
  id: number,
  change: (current: CoverLetter) => CoverLetter,
  event?: "cover-letter-written" | "cover-letter-edited",
): CoverLetter | null {
  return transaction((db) => {
    const row = db.prepare("SELECT cover_letter FROM applications WHERE id = ?").get(id) as
      | { cover_letter: string | null }
      | undefined;
    if (!row) return null;
    const next = change(row.cover_letter ? readCoverLetter(row.cover_letter) : EMPTY_LETTER);
    db.prepare(`UPDATE applications SET cover_letter = ?, updated_at = ${NOW} WHERE id = ?`).run(JSON.stringify(next), id);
    if (!row.cover_letter) recordApplicationEvent(id, "cover-letter-started");
    if (event === "cover-letter-written") recordApplicationEvent(id, event);
    if (event === "cover-letter-edited") recordApplicationEdit(id, event);
    return next;
  });
}

const now = () => new Date().toISOString();

/** Saves the wizard's answers. The letter, if there is one, stays as it is. */
export function saveCoverLetterAnswers(id: number, answers: unknown): CoverLetter | null {
  const parsed: CoverLetterAnswers = parse(coverLetterAnswersSchema, answers, "answers");
  return updateCoverLetter(id, (current) => ({ ...current, answers: parsed }));
}

/**
 * Saves a letter an agent (or the template) wrote, replacing any earlier one,
 * with a copy of the About you answers it was written with.
 */
export function saveGeneratedCoverLetter(id: number, generated: unknown): CoverLetter | null {
  const parsed: GeneratedLetter = parse(generatedLetterSchema, generated, "cover letter");
  const aboutYou = getAboutYou();
  return updateCoverLetter(id, (current) => ({
    ...current,
    ...parsed,
    aboutYou,
    generatedAt: now(),
    editedAt: null,
  }), "cover-letter-written");
}

/** Saves the user's own edits to the letter's text. */
export function saveCoverLetterText(id: number, letter: unknown): CoverLetter | null {
  const text = parse(generatedLetterSchema.shape.letter, letter, "cover letter");
  return updateCoverLetter(id, (current) => ({ ...current, letter: text, editedAt: now() }), "cover-letter-edited");
}

/**
 * Replaces one paragraph of the saved letter (counted from 0 after the
 * greeting, as the cover letter check counts them): an agent's rewrite of a
 * passage the user asked about. Null when there's no such application.
 */
export function reviseCoverLetterParagraph(id: number, paragraph: number, text: unknown): CoverLetter | null {
  const next = parse(z.string().trim().min(1).max(COVER_LETTER_LIMITS.answer * 2), text, "paragraph");
  if (/\n\s*\n/.test(next)) throw new ValidationError("The paragraph can't contain blank lines: write one paragraph.");
  return updateCoverLetter(id, (current) => {
    if (!current.letter) throw new ValidationError("That application has no cover letter yet.");
    const { greeting, paragraphs, signOff } = splitLetter(current.letter);
    if (!Number.isInteger(paragraph) || paragraph < 0 || paragraph >= paragraphs.length) {
      throw new ValidationError(`There's no paragraph ${paragraph}: the letter has ${paragraphs.length}, counted from 0.`);
    }
    paragraphs[paragraph] = next;
    const letter = [greeting, ...paragraphs, signOff].filter(Boolean).join("\n\n");
    return { ...current, letter, editedAt: now() };
  }, "cover-letter-edited");
}

/** Deletes the application's cover letter and the wizard's answers, to start over. */
export function clearCoverLetter(id: number): boolean {
  const result = getDb()
    .prepare(`UPDATE applications SET cover_letter = NULL, updated_at = ${NOW} WHERE id = ? AND cover_letter IS NOT NULL`)
    .run(id);
  const cleared = Number(result.changes) > 0;
  if (cleared) recordApplicationEvent(id, "cover-letter-cleared");
  return cleared;
}

// ---------- About you ----------

/** The About you answers, or null if the user hasn't given them yet. */
export function getAboutYou(): AboutYou | null {
  moveBaseIntro();
  const row = getDb().prepare("SELECT data FROM about_you WHERE id = 1").get() as { data: string } | undefined;
  if (!row) return null;
  const parsed = aboutYouSchema.safeParse(JSON.parse(row.data));
  return parsed.success ? parsed.data : null;
}

/**
 * The base letter used to hold an introduction. It's now part of the writing
 * sample, added after any text already there; moved once, then dropped from
 * the base letter.
 */
function moveBaseIntro() {
  const db = getDb();
  const row = db.prepare("SELECT value FROM app_settings WHERE key = 'base_cover_letter'").get() as
    | { value: string }
    | undefined;
  const raw = row && (JSON.parse(row.value) as { intro?: unknown });
  if (!raw || typeof raw.intro !== "string" || !raw.intro.trim()) return;
  const about = db.prepare("SELECT data FROM about_you WHERE id = 1").get() as { data: string } | undefined;
  const current = about ? aboutYouSchema.safeParse(JSON.parse(about.data)) : null;
  const base = current?.success ? current.data : aboutYouSchema.parse({});
  const sample = [base.writingSample, raw.intro.trim()].filter(Boolean).join("\n\n");
  saveAboutYou({ ...base, writingSample: sample.slice(0, COVER_LETTER_LIMITS.writingSample) });
  const { intro: _moved, ...rest } = raw;
  db.prepare("UPDATE app_settings SET value = ? WHERE key = 'base_cover_letter'").run(JSON.stringify(rest));
}

export function saveAboutYou(input: unknown): AboutYou {
  const about = parse(aboutYouSchema, input, "About you");
  getDb()
    .prepare(
      `INSERT INTO about_you (id, data) VALUES (1, ?)
       ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = ${NOW}`,
    )
    .run(JSON.stringify(about));
  return about;
}

// ---------- suggestions ----------

const NO_HINTS = (jobDescription: string): CoverLetterHints => ({
  postingHash: postingHash(jobDescription),
  source: "rules",
  duties: [],
  gaps: [],
  careerChange: null,
});

/**
 * The questionnaire's suggestions for an application: an agent's, if it saved
 * some for the posting as it is now, else the rule-based ones (computed, not
 * stored). Null when there's no such application.
 */
export function getCoverLetterHints(id: number): CoverLetterHints | null {
  const app = getApplication(id);
  if (!app) return null;
  const row = getDb().prepare("SELECT cover_letter_hints FROM applications WHERE id = ?").get(id) as {
    cover_letter_hints: string | null;
  };
  const jobDescription = jobPostingText(app) ?? "";
  if (row.cover_letter_hints) {
    const saved = coverLetterHintsSchema.safeParse(JSON.parse(row.cover_letter_hints));
    if (saved.success && saved.data.postingHash === postingHash(jobDescription)) return saved.data;
  }
  const profile = getProfile();
  return profile && jobDescription.trim() ? ruleHints(jobDescription, profile) : NO_HINTS(jobDescription);
}

/**
 * Saves an agent's suggestions for the application's posting as it is now.
 * Returns them, or null when there's no such application.
 */
export function saveCoverLetterHints(id: number, input: unknown): CoverLetterHints | null {
  const app = getApplication(id);
  if (!app) return null;
  const hints = parse(
    coverLetterHintsSchema,
    { ...(input as object), postingHash: postingHash(jobPostingText(app) ?? ""), source: "ai" },
    "suggestions",
  );
  getDb().prepare("UPDATE applications SET cover_letter_hints = ? WHERE id = ?").run(JSON.stringify(hints), id);
  return hints;
}

export function getBaseLetter(): BaseLetter | null {
  const row = getDb().prepare("SELECT value FROM app_settings WHERE key = 'base_cover_letter'").get() as
    | { value: string }
    | undefined;
  if (!row) return null;
  const parsed = baseLetterSchema.safeParse(JSON.parse(row.value));
  return parsed.success ? parsed.data : null;
}

/** Saves the parts given, keeping the rest. */
export function saveBaseLetter(patch: object): BaseLetter {
  moveBaseIntro(); // before the save drops it
  const base = parse(baseLetterSchema, { ...getBaseLetter(), ...patch }, "base letter");
  getDb()
    .prepare(
      `INSERT INTO app_settings (key, value) VALUES ('base_cover_letter', ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    )
    .run(JSON.stringify(base));
  return base;
}

/** A short fingerprint of what a draft piece is written from. */
function fingerprint(source: unknown): string {
  return createHash("sha256").update(JSON.stringify(source)).digest("hex").slice(0, 16);
}

/** What the opening and closing are written from: About you. */
function frameFrom(aboutYou: AboutYou | null): string {
  return fingerprint({ aboutYou });
}

/** What a story's paragraph is written from: the story and About you. */
function paragraphFrom(story: BaseLetter["stories"][number], aboutYou: AboutYou | null): string {
  return fingerprint({ story, aboutYou });
}

/** A draft piece as the page and the agent see it. */
export type DraftPieceView = { text: string; edited: boolean; stale: boolean };

/**
 * The base letter's draft, piece by piece: each with whether the user edited it and whether it's
 * out of date (what it was written from changed since). `missing` are the stories with no
 * paragraph yet. Null when nothing is drafted.
 */
export function baseDraftView(base: BaseLetter | null, aboutYou: AboutYou | null) {
  const draft = base?.draft;
  if (!base || !draft) return null;
  const frame = frameFrom(aboutYou);
  const view = (piece: DraftPiece | null, from: string): DraftPieceView | null =>
    piece && { text: piece.text, edited: piece.edited, stale: piece.from !== from };
  const paragraphs: Record<string, DraftPieceView> = {};
  for (const story of base.stories) {
    const piece = view(draft.paragraphs[story.id] ?? null, paragraphFrom(story, aboutYou));
    if (piece) paragraphs[story.id] = piece;
  }
  return {
    opening: view(draft.opening, frame),
    closing: view(draft.closing, frame),
    extra: view(draft.extra, frame),
    paragraphs,
    missing: base.stories.filter((s) => !paragraphs[s.id]).map((s) => s.id),
  };
}
export type BaseDraftView = NonNullable<ReturnType<typeof baseDraftView>>;

/** Pieces of the draft to save: the opening, the closing, the extra body 2, paragraphs by story id. */
export type DraftUpdate = { opening?: string; closing?: string; extra?: string; paragraphs?: Record<string, string> };

/**
 * Saves pieces of the base letter's draft, each up to date with what it's written from. By the
 * user (`edited`), a piece is marked as theirs; by AI, a piece the user edited is kept and listed
 * in `kept`. Paragraphs of stories that are gone are dropped. Throws on an unknown story id.
 */
export function saveBaseDraft(update: DraftUpdate, edited: boolean): { saved: string[]; kept: string[] } {
  const base = getBaseLetter();
  if (!base) throw new ValidationError("Add an achievement before drafting the letter.");
  const aboutYou = getAboutYou();
  const draft: BaseDraft = base.draft ?? { opening: null, closing: null, extra: null, paragraphs: {} };
  const saved: string[] = [];
  const kept: string[] = [];
  const put = (name: string, current: DraftPiece | null, text: string, from: string): DraftPiece | null => {
    if (!edited && current?.edited) {
      kept.push(name);
      return current;
    }
    saved.push(name);
    return { text: text.trim(), from, edited };
  };
  const frame = frameFrom(aboutYou);
  if (update.opening !== undefined) draft.opening = put("opening", draft.opening, update.opening, frame);
  if (update.closing !== undefined) draft.closing = put("closing", draft.closing, update.closing, frame);
  if (update.extra !== undefined) draft.extra = put("extra", draft.extra, update.extra, frame);
  for (const [id, text] of Object.entries(update.paragraphs ?? {})) {
    const story = base.stories.find((s) => s.id === id);
    if (!story) throw new ValidationError(`No achievement has the id "${id}".`);
    const piece = put(id, draft.paragraphs[id] ?? null, text, paragraphFrom(story, aboutYou));
    if (piece) draft.paragraphs[id] = piece;
  }
  draft.paragraphs = Object.fromEntries(
    Object.entries(draft.paragraphs).filter(([id]) => base.stories.some((s) => s.id === id)),
  );
  saveBaseLetter({ draft });
  return { saved, kept };
}

/** Lets AI redraft a piece the user edited: it's no longer marked as theirs. */
export function releaseDraftPiece(piece: string): void {
  const draft = getBaseLetter()?.draft;
  if (!draft) return;
  const current =
    piece === "opening" || piece === "closing" || piece === "extra" ? draft[piece] : draft.paragraphs[piece];
  if (!current?.edited) return;
  current.edited = false;
  saveBaseLetter({ draft });
}
