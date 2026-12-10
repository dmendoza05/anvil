import type { AboutYou } from "./cover-letter";
import { avoidWordFindings } from "./cover-letter-check";
import { sentences } from "./cover-letter-template-check";

/**
 * Checks on About you's writing sample, which sets the voice of every letter
 * (humanizer.md's embedded mode copies its style). Keys of `aboutYou.check`
 * in the messages.
 */
export type SampleCheck =
  | { key: "noSample" }
  | { key: "short" }
  | { key: "formal" }
  | { key: "avoided"; word: string };

/** The sample needs this many sentences to show a style (the form asks for 3–6). */
const ENOUGH_SENTENCES = 3;

/**
 * Signs the sample is a cover letter or reads like one: the form asks for
 * something casual, since a letter's style is what the sample should fix. English only.
 */
const LETTER_LIKE =
  /\b(?:dear\s+(?:hiring|sir|madam|mr|ms|mrs)|hiring manager|to whom it may concern|i am writing to|i'm writing to (?:apply|express)|(?:apply|application) for (?:the|this) (?:position|role)|sincerely|best regards)\b/i;

export function checkWritingSample(about: AboutYou | null): SampleCheck[] {
  const sample = about?.writingSample?.trim();
  if (!sample) return [{ key: "noSample" }];
  const checks: SampleCheck[] = [];
  if (sentences(sample).length < ENOUGH_SENTENCES) checks.push({ key: "short" });
  if (LETTER_LIKE.test(sample)) checks.push({ key: "formal" });
  for (const found of avoidWordFindings([sample], about?.avoidWords ?? []))
    checks.push({ key: "avoided", word: found.excerpt ?? "" });
  return checks;
}
