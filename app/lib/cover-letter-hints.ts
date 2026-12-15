/**
 * Suggestions for the cover-letter questionnaire: the chips it offers so the
 * user starts from something instead of a blank box.
 *
 * - duties: what the job involves, for "Which parts of the job interest you most?"
 * - gaps: what the posting asks for that the resume doesn't show, required first
 * - careerChange: a "My move from X to Y" chip, which only the AI pass can
 *   write well (rules leave it empty)
 *
 * Rules (this file) work without AI, from the posting's sections and the
 * job-match vocabulary. An agent can save better hints for the same posting
 * (source "ai"); they're kept until the posting changes (postingHash).
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */
import { z } from "zod";

import type { Profile } from "./db/profile.server";
import { termsInLine } from "./job-match";

export const HINT_LIMITS = { duties: 8, gaps: 8, chip: 120 } as const;

const chip = (max: number) => z.string().trim().min(1).max(max);

export const coverLetterHintsSchema = z.object({
  /** postingHash() of the job description the hints were made from. */
  postingHash: z.string(),
  source: z.enum(["rules", "ai"]),
  duties: z.array(chip(HINT_LIMITS.chip)).max(HINT_LIMITS.duties).default([]),
  gaps: z
    .array(z.object({ label: chip(HINT_LIMITS.chip), level: z.enum(["required", "preferred"]) }))
    .max(HINT_LIMITS.gaps)
    .default([]),
  /** "My move from QA to engineering", when the profile shows a clear change of field. */
  careerChange: chip(HINT_LIMITS.chip).nullable().default(null),
});

export type CoverLetterHints = z.infer<typeof coverLetterHintsSchema>;
export type GapHint = CoverLetterHints["gaps"][number];

/**
 * A short fingerprint of the job description, so saved hints are dropped when
 * the posting is edited. FNV-1a: no crypto module, so it runs anywhere.
 */
export function postingHash(jobDescription: string): string {
  let hash = 0x811c9dc5;
  for (const ch of jobDescription.replace(/\s+/g, " ").trim()) {
    hash ^= ch.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

// ---------- the posting's sections ----------

export type SectionKind = "duties" | "required" | "preferred" | "other";

const HEADINGS: [Exclude<SectionKind, "other">, RegExp][] = [
  ["preferred", /^(nice[- ]to[- ]haves?|preferred|bonus|pluses|extra credit|good to have|desired)\b/i],
  [
    "required",
    /^(requirements|required|(minimum |basic |preferred )?qualifications|must[- ]haves?|what you('ll)? (need|bring)|you have|you bring|who you are|education( and experience)?|skills( and experience)?|experience)\b/i,
  ],
  [
    "duties",
    /^((essential |key |main |primary )?(duties|responsibilities)|what you('ll| will) (do|work on)|the role|your role|day[- ]to[- ]day|in this role|you will)\b/i,
  ],
];

/** Headings that end the parts we read: everything about the company, pay and process. */
const OTHER_HEADING =
  /^(about( us| the company| [A-Z]\w+)?|who we are|our (mission|story|values|team)|benefits|perks|compensation|salary|pay|location|equal (employment )?opportunity|eeo|how to apply|why (join|work)|what we offer)\b/i;

const BULLET = /^\s*([-*•·▪◦–]|\d+[.)])\s+/;

/** What may follow a known heading's words: "Required skills", "Responsibilities and duties". */
const HEADING_TAIL =
  /^( (qualifications|skills|experience|requirements|points))?( \([^)]*\))?( (and|&|\/) [\w' -]+)?( (for|at|if) .+)?$/i;

/**
 * Whether a line is a heading rather than an item: short, no bullet, not ending
 * like a sentence, and either ending in a colon, sitting above a bulleted list,
 * or naming a section and nothing more. A short requirement pasted without a
 * bullet ("Experience with Kubernetes") is none of those.
 */
function isHeading(line: string, next: string): boolean {
  if (line.length > 60 || BULLET.test(line) || /[.;,]$/.test(line)) return false;
  if (line.endsWith(":") || BULLET.test(next)) return true;
  // "Location: Remote", and "About Acme" or "Why join us", whatever follows.
  if (/^(location|work type|salary|compensation|pay):|^(about|why (join|work))\b/i.test(line)) return true;
  const heading = line.replace(/^\W+|\s+$/g, "");
  return [...HEADINGS.map(([, re]) => re), OTHER_HEADING].some((re) => {
    const found = heading.match(re);
    return found !== null && HEADING_TAIL.test(heading.slice(found[0].length));
  });
}

/**
 * Splits a posting into its sections' items. A known heading starts a section;
 * an unknown short line inside one (a sub-heading like "Back-End Development")
 * doesn't end it; an about-us, benefits or pay heading does.
 */
export function postingSections(jobDescription: string): { kind: SectionKind; text: string }[] {
  const items: { kind: SectionKind; text: string }[] = [];
  let kind: SectionKind = "other";
  const lines = jobDescription.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    if (isHeading(line, lines[i + 1] ?? "")) {
      const heading = line.replace(/^\W+|[:\s]+$/g, "");
      const known = HEADINGS.find(([, re]) => re.test(heading));
      if (known) kind = known[0];
      else if (OTHER_HEADING.test(heading)) kind = "other";
      continue; // a sub-heading keeps the section it's in
    }
    items.push({ kind, text: line.replace(BULLET, "").trim() });
  }
  return items;
}

// ---------- chips from rules ----------

/**
 * "laboratory information management system (LIMS)" → "LIMS": a phrase whose
 * words' initials spell the acronym after it.
 */
function useAcronyms(line: string): string {
  return line.replace(/((?:[\p{L}-]+\s+){1,7})\(([A-Z]{2,7})\)/gu, (whole, phrase: string, acronym: string) => {
    const words = phrase.trim().split(/\s+/);
    const start = words.length - acronym.length;
    if (start < 0) return whole;
    const initials = words.slice(start).map((w) => w[0].toUpperCase()).join("");
    return initials === acronym ? [...words.slice(0, start), acronym].join(" ") : whole;
  });
}

/**
 * A duty short enough for a chip: acronyms for their long names, then up to
 * the first natural break after the main clause, else cut at a word. Never at
 * "and" or "to", which drop what the duty is about.
 */
export function shortenDuty(text: string, max = 80): string {
  const line = useAcronyms(text.replace(/\s+/g, " ")).replace(/[.;:]+$/, "");
  if (line.length <= max) return line;
  for (const b of [", ", "; ", " (", " such as ", " for ", " – ", " - "]) {
    const at = line.indexOf(b, 40);
    if (at > 0 && at <= max) return line.slice(0, at);
  }
  return line.slice(0, line.lastIndexOf(" ", max - 1)) + "…";
}

/** "Python, Django, Flask": the terms of one requirement the resume doesn't show. */
function gapLabel(terms: string[]): string {
  return terms.slice(0, 3).join(", ");
}

/**
 * What one requirement asks for that the resume doesn't show. Its comma-separated
 * parts count apart ("React and/or Next.js, HTML, CSS": having HTML doesn't cover
 * React), and a part is covered when the resume shows any of its terms, since
 * within a part they're usually alternatives ("Python or Java", "such as Django").
 */
function missingIn(requirement: string, resume: Profile): string[] {
  const missing: string[] = [];
  for (const part of requirement.split(/,\s+(?![^(]*\))/)) {
    const terms = termsInLine(part, resume);
    if (terms.length > 0 && !terms.some((t) => t.inResume)) missing.push(...terms.map((t) => t.term));
  }
  return [...new Set(missing)];
}

/** The rule-based hints for a posting. Duties and gaps keep the posting's order (required gaps first). */
export function ruleHints(jobDescription: string, resume: Profile): CoverLetterHints {
  const sections = postingSections(jobDescription);

  const duties = [...new Set(sections.filter((s) => s.kind === "duties").map((s) => shortenDuty(s.text)))].slice(
    0,
    HINT_LIMITS.duties,
  );

  const gaps: GapHint[] = [];
  const seen = new Set<string>();
  for (const level of ["required", "preferred"] as const) {
    for (const item of sections.filter((s) => s.kind === level)) {
      const missing = missingIn(item.text, resume).filter((t) => !seen.has(t));
      if (missing.length === 0) continue;
      missing.forEach((t) => seen.add(t));
      gaps.push({ label: gapLabel(missing), level });
    }
  }

  return {
    postingHash: postingHash(jobDescription),
    source: "rules",
    duties,
    gaps: gaps.slice(0, HINT_LIMITS.gaps),
    careerChange: null,
  };
}

// ---------- requirements ----------

/** A requirement about schooling: real, but not what a paragraph about experience answers. */
const EDUCATION = /\b(bachelor|master['’]?s|ph\.?d|degree|diploma|b\.?s\.?c?\b|m\.?s\.?c\b)/i;

/**
 * The posting's requirements, what body paragraph 1 can answer: in the
 * posting's order, with schooling last so the first one is about experience.
 */
export function postingRequirements(jobDescription: string): string[] {
  const lines = postingSections(jobDescription)
    .filter((s) => s.kind === "required")
    .sort((a, b) => Number(EDUCATION.test(a.text)) - Number(EDUCATION.test(b.text)));
  return [...new Set(lines.map((s) => shortenDuty(s.text, 160)))].slice(0, HINT_LIMITS.duties);
}

/** The posting asks for on-site or hybrid work, so "Mention where you'd work?" is worth asking. */
export function asksOnsite(jobDescription: string): boolean {
  return /\b(on[- ]?site|in[- ](the )?office|hybrid|in[- ]person)\b/i.test(jobDescription);
}

/** Degree levels, lowest first: one the resume shows meets a requirement at its level or below. */
const DEGREE_LEVELS: [RegExp, number][] = [
  [/\b(associate['’]?s?)\b/i, 1],
  [/\b(bachelor['’]?s?|b\.?a\.?|b\.?s\.?c?|undergraduate)\b/i, 2],
  [/\b(master['’]?s?|m\.?s\.?c?|m\.?a\.?|mba)\b/i, 3],
  [/\b(ph\.?d|doctorate)\b/i, 4],
];
const levelOf = (text: string) => DEGREE_LEVELS.find(([re]) => re.test(text))?.[1] ?? null;

/**
 * The posting's required degrees that the resume's education doesn't show, as gap labels: a line
 * that asks for a degree, when no education entry is at that level (any degree, for "a degree").
 * The user decides whether to address them; "or equivalent experience" stays in the label.
 */
export function degreeGaps(jobDescription: string, resume: Profile): string[] {
  const held = (resume.education ?? []).map((e) => levelOf(`${e.degree ?? ""}`) ?? (e.degree ? 0 : null));
  const best = Math.max(-1, ...held.filter((l): l is number => l !== null));
  return [
    ...new Set(
      postingSections(jobDescription)
        .filter((s) => s.kind === "required" && EDUCATION.test(s.text))
        .filter((s) => {
          const needed = levelOf(s.text);
          return needed === null ? best < 0 : best < needed;
        })
        .map((s) => shortenDuty(s.text)),
    ),
  ];
}
