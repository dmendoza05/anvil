import type { Story } from "./cover-letter";

/**
 * Checks on one base-letter achievement, by what SKILL.md asks of a body
 * paragraph: the user's exact experience and a specific result, in their own
 * words. Keys of `coverLetter.base.storyCheck` in the messages.
 */
export type StoryCheck =
  | { key: "copied" }
  | { key: "noResult" }
  | { key: "noNumber" }
  | { key: "weak"; phrase: string };

/** Runs this long or longer, word for word, count as copied. */
const COPIED_RUN = 8;
/** A resume line shorter than this isn't checked: short phrases repeat by chance. */
const SHORTEST_LINE = 5;

/** Openers that describe a duty, not what the user did. English only. */
const WEAK_OPENER =
  /^(?:I\s+)?(?:was\s+)?(responsible for|tasked with|in charge of|helped(?: with)?|assisted(?: with)?|worked on|participated in|involved in)\b/i;

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}%$]+/gu) ?? [];

function runs(list: string[], n: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= list.length; i++) out.add(list.slice(i, i + n).join(" "));
  return out;
}

/** Whether `text` repeats a resume line word for word, for 8 words or the whole line. */
function copiesResume(text: string, resumeLines: string[]): boolean {
  const own = words(text);
  return resumeLines.some((line) => {
    const theirs = words(line);
    if (theirs.length < SHORTEST_LINE) return false;
    const n = Math.min(COPIED_RUN, theirs.length);
    if (own.length < n) return false;
    const mine = runs(own, n);
    return [...runs(theirs, n)].some((run) => mine.has(run));
  });
}

/** What would make one achievement stronger. Stories not from the resume are never "copied". */
export function checkStory(story: Story, resumeLines: string[]): StoryCheck[] {
  const checks: StoryCheck[] = [];
  if (copiesResume(`${story.did} ${story.result ?? ""}`, resumeLines)) checks.push({ key: "copied" });
  const weak = story.did.trim().match(WEAK_OPENER);
  if (weak) checks.push({ key: "weak", phrase: weak[1] });
  if (!story.result?.trim()) checks.push({ key: "noResult" });
  else if (!/\d/.test(story.result)) checks.push({ key: "noNumber" });
  return checks;
}
