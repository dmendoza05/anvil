/**
 * Suggestions for the cover-letter questionnaire: the chips it offers so the
 * user starts from something instead of a blank box.
 *
 * - duties: what the job involves, for "Which parts of the job interest you most?"
 * - gaps: what the posting asks for that the resume doesn't show, required first
 * - proof: the resume's bullets, best evidence first
 * - bulletLabels, careerChange: short chip labels and a "My move from X to Y"
 *   chip, which only the AI pass can write well (rules leave them empty)
 *
 * Rules (this file) work without AI, from the posting's sections and the
 * job-match vocabulary. An agent can save better hints for the same posting
 * (source "ai"); they're kept until the posting changes (postingHash).
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */
import { z } from "zod";

import { STOPWORDS, tokens } from "./cover-letter-template-check";
import type { Profile } from "./db/profile.server";
import { rankBulletsForJob, termsInLine, type RankedBullet } from "./job-match";

export const HINT_LIMITS = { duties: 8, gaps: 8, chip: 120, bulletLabel: 80, bulletLabels: 20 } as const;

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
  /** Short chip labels for long resume bullets (the full bullet stays the answer). */
  bulletLabels: z
    .array(z.object({ bullet: chip(2000), label: chip(HINT_LIMITS.bulletLabel) }))
    .max(HINT_LIMITS.bulletLabels)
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
    bulletLabels: [],
    careerChange: null,
  };
}

// ---------- proof ----------

/** How many resume lines the body paragraph steps offer. */
export const PROOF_CHIPS = 6;

/** Every bullet and project description on a resume: what a proof pick or label can name. */
export function resumeBullets(resume: Profile): string[] {
  return [
    ...(resume.experience ?? []).flatMap((e) => e.bullets),
    ...(resume.projects ?? []).map((p) => p.description ?? ""),
  ]
    .map((b) => b.trim())
    .filter(Boolean);
}

/**
 * A result the reader can picture: money, a percentage or multiple, "100+", a
 * count of something ("3 products", "40 schools"), or a count word. Not a digit
 * inside a name or range ("K–5", "Python 3", "Q4").
 */
const HAS_RESULT =
  /\$\s?\d|(?<![\p{L}\d–-])\d[\d,.]*\s?(%|x\b|\+)|(?<![\p{L}\d–.-])\d[\d,]*\s+(?!(?:am|pm)\b)\p{L}|\b(dozens|hundreds|thousands|millions|doubled|tripled|halved)\b/iu;

/**
 * The resume's bullets for "Which accomplishment should lead?": ones with a
 * result first, then by how well they fit the posting, nudged toward the most
 * recent roles (projects count as recent). Ties keep the resume's order.
 */
export function rankProof(resume: Profile, jobDescription: string): RankedBullet[] {
  const recency = (b: RankedBullet) => (b.roleIndex === null ? 0.5 : Math.max(0, 1 - b.roleIndex * 0.5));
  return rankBulletsForJob(resume, jobDescription)
    .map((b, order) => ({ b, order, result: HAS_RESULT.test(b.text) ? 1 : 0, fit: b.score + recency(b) }))
    .sort((x, y) => y.result - x.result || y.fit - x.fit || x.order - y.order)
    .map(({ b }) => b);
}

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

/** Words requirements are padded with: sharing one says nothing about a line. */
const REQUIREMENT_FILLER = new Set(
  "ability able create creating development experience experienced familiarity framework knowledge proficiency proficient related skill strong such tool understanding use used using work working year".split(
    " ",
  ),
);

/** A text's telling words, singular. */
function tellingWords(text: string): Set<string> {
  return new Set(
    tokens(text)
      .map((t) => t.word.replace(/(?<=\w{3})s$/, ""))
      .filter((w) => w.length > 2 && !STOPWORDS.has(w) && !REQUIREMENT_FILLER.has(w)),
  );
}

/**
 * The resume lines for one requirement, closest first: lines naming its skills,
 * then lines from a role whose technologies list them, then lines sharing its
 * words. Ties keep the order given. `matched` counts the lines with any of
 * these, which come first.
 */
export function rankForNeed(
  candidates: RankedBullet[],
  need: string | null,
  resume: Profile,
): { lines: RankedBullet[]; matched: number } {
  if (!need) return { lines: candidates, matched: 0 };
  const terms = new Set(termsInLine(need, resume).map((t) => t.term));
  const words = tellingWords(need);
  const hits = (text: string) => termsInLine(text, resume).filter((t) => terms.has(t.term)).length;
  const scored = candidates.map((line, order) => {
    const role = line.roleIndex === null ? null : resume.experience?.[line.roleIndex];
    const shared = [...tellingWords(line.text)].filter((w) => words.has(w)).length;
    const score = hits(line.text) * 4 + hits((role?.technologies ?? []).join(", ")) * 2 + shared;
    return { line, order, score };
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return { lines: scored.map((s) => s.line), matched: scored.filter((s) => s.score > 0).length };
}

/** The posting asks for on-site or hybrid work, so "Mention where you'd work?" is worth asking. */
export function asksOnsite(jobDescription: string): boolean {
  return /\b(on[- ]?site|in[- ](the )?office|hybrid|in[- ]person)\b/i.test(jobDescription);
}
