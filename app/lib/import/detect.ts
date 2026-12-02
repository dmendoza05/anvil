import type { Profile } from "~/lib/db/profile.server";

/**
 * Best-effort guesses at contact details from resume text, so the form starts
 * partly filled in. Claude Code (or the user) fills in the rest.
 */
export function detectBasics(text: string): Partial<Profile> {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const found: Partial<Profile> = {};

  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (email) found.email = email[0];

  const linkedin = text.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+/i);
  if (linkedin) found.linkedin = linkedin[0].replace(/^https?:\/\/(www\.)?/i, "");

  const github = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9-]+/i);
  if (github) found.github = github[0].replace(/^https?:\/\/(www\.)?/i, "");

  // A name is usually the first line: 2-4 capitalized words, nothing else.
  const first = lines[0];
  if (first && first.length <= 60 && /^\p{Lu}[\p{L}'.-]*(?:\s+\p{Lu}[\p{L}'.-]*){1,3}$/u.test(first)) {
    found.name = first;
  }
  return found;
}
