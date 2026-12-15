/**
 * "What to draw on": the parts of a resume a cover letter can lean on, and
 * which of them to preselect for a posting, by the keywords they share with it.
 *
 * Relative imports only: the MCP server may load this outside Vite.
 */
import {
  baseLetterFor,
  COVER_LETTER_LIMITS,
  DRAW_ON_GROUPS,
  type BaseLetter,
  type DrawOn,
  type JobBaseLetter,
} from "./cover-letter";
import type { Profile } from "./db/profile.server";
import { matchJob } from "./job-match";

/** One thing to pick: its label, which is what gets saved, and the text matched against the posting. */
type Item = { label: string; text: string };

const item = (label: string, ...text: (string | undefined)[]): Item => ({
  label: label.slice(0, COVER_LETTER_LIMITS.shortAnswer).trim(),
  text: [label, ...text].filter(Boolean).join("\n").toLowerCase(),
});

function itemsOf(resume: Profile): Record<keyof DrawOn, Item[]> {
  return {
    roles: (resume.experience ?? []).map((e) =>
      item(`${e.title} · ${e.company}`, ...e.bullets, e.technologies?.join(", ")),
    ),
    // Hidden sections don't print, so they aren't offered.
    projects: (resume.projectsSection ? [] : (resume.projects ?? [])).map((p) =>
      item(p.name, p.description, p.technologies?.join(", ")),
    ),
    education: (resume.education ?? []).map((e) =>
      item([e.degree, e.institution].filter(Boolean).join(", "), e.minor, e.coursework?.join(", ")),
    ),
    skills: (resume.skills ?? []).flatMap((g) => g.items.map((s) => item(s))),
    other: (resume.customSections ?? [])
      .filter((s) => !s.hidden)
      .flatMap((s) =>
        s.entries.map((e) => item(`${s.title}: ${e.title}`, e.subtitle, e.description, e.technologies?.join(", "))),
      ),
  };
}

/** One pattern per keyword the posting and resume share. */
function sharedTerms(resume: Profile, posting: string): RegExp[] {
  return (matchJob(resume, posting)?.matched ?? []).map(
    (k) => new RegExp(`(?<![a-z0-9])${k.term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`),
  );
}

const hits = (terms: RegExp[], text: string) => terms.filter((t) => t.test(text.toLowerCase())).length;

/** The base letter for one job, its stories ordered closest to the posting first. */
export function baseLetterForJob(
  base: BaseLetter,
  job: { company: string; role: string },
  resume: Profile,
  posting: string,
): JobBaseLetter {
  const filled = baseLetterFor(base, job.company, job.role);
  const terms = sharedTerms(resume, posting);
  const score = (s: { label: string; text: string }) => hits(terms, `${s.label}\n${s.text}`);
  return { ...filled, stories: [...filled.stories].sort((a, b) => score(b) - score(a)) };
}

/** How many of each to preselect: enough to support a one-page letter. */
const SUGGESTED: Record<keyof DrawOn, number> = { roles: 2, projects: 1, education: 1, skills: 6, other: 1 };

/** A skill's rating (1-5, or null) and explanation, from the Skills page. */
export type SkillNoteForLetter = { rating: number | null; explanation: string | null };

/**
 * Everything the resume offers, and what to preselect for the posting. Skills list the ones the
 * posting mentions first, the user's highest rated first among them, unrated after; a skill they
 * rated 1-2 is never preselected and is listed in `newerSkills` instead, for the gaps step.
 * `skillNotes` are keyed by lowercase skill name.
 */
export function drawOnFor(
  resume: Profile,
  posting: string,
  skillNotes: Record<string, SkillNoteForLetter> = {},
): { options: DrawOn; suggested: DrawOn; newerSkills: string[] } {
  const items = itemsOf(resume);
  const terms = sharedTerms(resume, posting);
  const options = {} as DrawOn;
  const suggested = {} as DrawOn;
  const rating = (label: string) => skillNotes[label.toLowerCase()]?.rating ?? null;
  // Rated before unrated, highest first.
  const byRating = (a: string, b: string) => (rating(b) ?? 0) - (rating(a) ?? 0);
  let newerSkills: string[] = [];
  for (const group of DRAW_ON_GROUPS) {
    const scored = items[group].map((i) => ({ label: i.label, score: hits(terms, i.text) }));
    const matched = scored
      .filter((i) => i.score > 0)
      .sort((a, b) => (group === "skills" ? byRating(a.label, b.label) : 0) || b.score - a.score);
    if (group === "skills") {
      const rest = scored.filter((i) => i.score === 0).sort((a, b) => byRating(a.label, b.label));
      options.skills = [...new Set([...matched, ...rest].map((i) => i.label))];
      const low = (label: string) => (rating(label) ?? 3) <= 2;
      suggested.skills = [...new Set(matched.filter((i) => !low(i.label)).map((i) => i.label))].slice(0, SUGGESTED.skills);
      newerSkills = [...new Set(matched.filter((i) => low(i.label)).map((i) => i.label))];
      continue;
    }
    options[group] = [...new Set(items[group].map((i) => i.label))];
    suggested[group] = [...new Set(matched.map((i) => i.label))].slice(0, SUGGESTED[group]);
  }
  // Nothing matched: still start from the latest role and education.
  if (suggested.roles.length === 0) suggested.roles = options.roles.slice(0, 1);
  if (suggested.education.length === 0) suggested.education = options.education.slice(0, 1);
  return { options, suggested, newerSkills };
}
