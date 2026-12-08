/**
 * Cover letters: what the wizard asks, what "About you" holds, and what an
 * application's saved letter looks like. One definition, used by the database
 * (validation), the agent tools (their parameters) and the app (types, labels).
 *
 * The letter follows the cover-letter-generator skill
 * (.claude/skills/cover-letter-generator); see its SOURCE.md for how Anvil
 * adapts it.
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */
import { z } from "zod";

// ---------- limits ----------

export const COVER_LETTER_LIMITS = {
  /** The skill's target length for the letter's paragraphs (greeting and sign-off not counted). */
  minWords: 250,
  maxWords: 400,
  /** Characters, for storage: generous, so an over-long draft can still be saved and trimmed. */
  letter: 8000,
  shortAnswer: 200,
  answer: 1000,
  story: 600,
  /** About you: a few sentences the user wrote, for the letter to copy their style. */
  writingSample: 1500,
  /** What happened behind a resume line: as long as the bullet context it can start from. */
  happened: 2000,
  maxAvoidWords: 20,
  avoidWord: 40,
  talkingPoint: 400,
  maxTalkingPoints: 5,
} as const;

// ---------- choices ----------

export const WHY_NOW_REASONS = {
  growth: "Room to grow",
  "new-domain": "A new domain or industry",
  mission: "A mission I care about",
  scope: "Bigger scope or ownership",
  "hands-on": "Getting back to hands-on work",
  stability: "Stability",
  relocation: "Relocation or remote work",
} as const;

/** The skill's industry guidance ("Industry-Specific Considerations"). */
export const INDUSTRIES = {
  tech: "Tech / engineering",
  creative: "Marketing / creative",
  finance: "Finance / consulting",
  other: "Other",
} as const;

export const COMPANY_STAGES = {
  startup: "Startup",
  enterprise: "Established company",
} as const;

/** The skill's "Handling Common Scenarios". */
export const SCENARIOS = {
  standard: "A good fit",
  "career-change": "Career change",
  underqualified: "A stretch role",
  overqualified: "Overqualified",
} as const;

/** The skill's opening hook types. */
export const OPENINGS = {
  "company-knowledge": "Company knowledge",
  "mutual-connection": "Mutual connection",
  "problem-solver": "Problem solver",
  achievement: "Achievement",
  "industry-insight": "Industry insight",
} as const;

const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

// ---------- schemas ----------

const text = (max: number) => z.string().trim().min(1).max(max);
/** Optional free text: empty means not answered. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => v || null);

/**
 * SKILL.md's closing lines ("Strong Closing Example"), which the letter keeps as
 * they are. Words the user would never use still appear in these lines.
 */
export const SKILL_CLOSING_LINES = [
  "I'm excited about the opportunity to bring my [specific skill] experience to [Company]'s [specific initiative or product].",
  "I'd welcome the chance to discuss how my background in [key area] could contribute to your team's goals.",
  "Thank you for considering my application.",
] as const;

/** The words the closing lines are built from, lowercased: "excited", "opportunity", "welcome"… */
export const SKILL_CLOSING_WORDS: ReadonlySet<string> = new Set(
  SKILL_CLOSING_LINES.flatMap(
    (line) =>
      line
        .replace(/\[[^\]]*\]/g, " ")
        .toLowerCase()
        .match(/[a-z]+/g) ?? [],
  ).filter((w) => w.length > 4),
);

/** Words people often never want in their letter, offered a click away. None is in SKILL_CLOSING_LINES. */
export const AVOID_SUGGESTIONS = [
  "passionate",
  "leverage",
  "synergy",
  "thrilled",
  "results-driven",
  "team player",
  "dynamic",
] as const;

/**
 * Answered once and reused in every letter: how the user sounds, not what
 * they did (that's the resume and its bullet notes). Kept apart from the
 * profile, so it never prints on a resume.
 */
export const aboutYouSchema = z.object({
  writingSample: optionalText(COVER_LETTER_LIMITS.writingSample),
  /** Used only where SKILL.md asks for motivation: a career change, or overqualified. */
  whyNow: z
    .array(z.enum(keys(WHY_NOW_REASONS)))
    .max(3)
    .default([]),
  whyNowNote: optionalText(COVER_LETTER_LIMITS.story),
  avoidWords: z
    .array(z.string().trim().min(1).max(COVER_LETTER_LIMITS.avoidWord))
    .max(COVER_LETTER_LIMITS.maxAvoidWords)
    .default([]),
  /** Older About you: a story in the user's words, with no resume line. No longer asked. */
  story: optionalText(COVER_LETTER_LIMITS.story),
});

const approachFields = {
  industry: z.enum(keys(INDUSTRIES)),
  /** null: neither fits (or the posting doesn't say). */
  stage: z.enum(keys(COMPANY_STAGES)).nullable(),
  scenario: z.enum(keys(SCENARIOS)),
  opening: z.enum(keys(OPENINGS)),
};

/** What the agent (or the template) decided about the letter's approach. */
export const approachSchema = z.object({ ...approachFields, stage: approachFields.stage.default(null) });

/** How the user first came across the company (question 1). */
export const FOUND_VIA = ["used-product", "school-or-lab", "someone", "posting", "other"] as const;
/** What sets them apart, beyond the resume (question 3); a career-change chip is stored as its own text. */
export const BRING_KINDS = ["past-field", "side-project", "people", "hard-lesson"] as const;
/** Whether to mention that they can work where the job is. */
export const ONSITE = ["local", "relocate", "omit"] as const;

/**
 * The experience for a body paragraph, with what happened: a resume line, or
 * (bullet null) something that isn't on the resume. For a line in the work
 * history, `happened` starts as that bullet's context, and stays with the
 * letter: Work History isn't changed.
 */
const linePickSchema = z.object({
  bullet: optionalText(COVER_LETTER_LIMITS.answer),
  happened: optionalText(COVER_LETTER_LIMITS.happened),
});

/**
 * The questionnaire's answers for one application, one group per part of
 * SKILL.md's template. Everything is optional until the letter is written.
 */
const answersObject = z.object({
  // 1. Why this job
  foundVia: z.enum(FOUND_VIA).nullable().default(null),
  /** What happened, and why it matters to them. */
  foundStory: optionalText(COVER_LETTER_LIMITS.answer),
  /** The job's duties they're drawn to (the chips' text, or their own words). */
  roleParts: z.array(text(COVER_LETTER_LIMITS.shortAnswer)).max(8).default([]),
  roleWhy: optionalText(COVER_LETTER_LIMITS.answer),
  // 2. Your strongest match: body paragraph 1, [Their Need] + [Your Experience] + [Result]
  /** The requirement they chose to answer; null: the posting's primary one. */
  need: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  match: linePickSchema.nullable().default(null),
  // 3. What else you bring: body paragraph 2, another skill, the gaps and on-site work
  extra: linePickSchema.nullable().default(null),
  // Older questionnaires: the story and a detail behind the first pick, and what they bring.
  proofStory: optionalText(COVER_LETTER_LIMITS.answer),
  proofDetail: optionalText(COVER_LETTER_LIMITS.answer),
  bring: z
    .array(z.union([z.object({ kind: z.enum(BRING_KINDS) }), z.object({ careerChange: text(COVER_LETTER_LIMITS.shortAnswer) })]))
    .max(6)
    .default([]),
  bringStory: optionalText(COVER_LETTER_LIMITS.answer),
  /** Requirements the resume doesn't show that they chose to address (the chips' labels). */
  gaps: z.array(text(COVER_LETTER_LIMITS.shortAnswer)).max(8).default([]),
  /** How they've used them or started learning them; null: lean on what transfers. */
  gapsHow: optionalText(COVER_LETTER_LIMITS.answer),
  onsite: z.enum(ONSITE).nullable().default(null),
  // 4. Write: who it's for
  /** Older questionnaires: "Why should they talk to you?", now About you's writing sample. */
  voiceSample: optionalText(COVER_LETTER_LIMITS.answer),
  /** Who referred them, and how they know them. */
  referral: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  /** "Jane Doe, Engineering Manager": the reader's name and title. */
  recipient: optionalText(COVER_LETTER_LIMITS.shortAnswer),
});

/**
 * Answers saved while the proof was one ordered list of picks: its first
 * resume line becomes body 1's match, the second body 2's extra.
 */
function upgradeProof(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || !("proof" in raw) || "match" in raw || "extra" in raw) return raw;
  const { proof, ...rest } = raw as { proof: unknown };
  const lines = (Array.isArray(proof) ? proof : []).flatMap((p) =>
    p && typeof p === "object" && typeof (p as { bullet?: unknown }).bullet === "string"
      ? [{ bullet: (p as { bullet: string }).bullet, happened: (p as { happened?: unknown }).happened ?? null }]
      : [],
  );
  return { ...rest, match: lines[0] ?? null, extra: lines[1] ?? null };
}

export const coverLetterAnswersSchema = z.preprocess(upgradeProof, answersObject);

export type LinePick = z.infer<typeof linePickSchema>;
export type BringPick = z.infer<typeof coverLetterAnswersSchema>["bring"][number];

/** "Jane Doe, Engineering Manager" → name and title. */
export function recipientParts(recipient: string | null): { name: string | null; title: string | null } {
  if (!recipient) return { name: null, title: null };
  const [name, ...rest] = recipient.split(",");
  return { name: name.trim() || null, title: rest.join(",").trim() || null };
}

/**
 * Answers saved by the first questionnaire (whyCompany, strengths…), moved to
 * today's questions, so nothing the user wrote is lost.
 */
function upgradeAnswers(old: Record<string, unknown>): unknown {
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const why = str(old.whyCompany);
  const product = str(old.usesProduct);
  const gaps = Array.isArray(old.gaps) ? (old.gaps as { keyword?: unknown; response?: unknown }[]) : [];
  const referral = old.referral as { name?: unknown; relation?: unknown } | null | undefined;
  return {
    foundVia: product ? "used-product" : why ? "other" : null,
    foundStory: [why, product].filter((v): v is string => Boolean(v)).map((v) => (/[.!?]$/.test(v) ? v : `${v}.`)).join(" ") || null,
    proof: Array.isArray(old.strengths) ? old.strengths.filter((b) => str(b)).map((bullet) => ({ bullet })) : [],
    gaps: gaps.map((g) => str(g.keyword)).filter(Boolean),
    gapsHow:
      gaps
        .filter((g) => str(g.keyword) && str(g.response))
        .map((g) => `${str(g.keyword)}: ${str(g.response)}`)
        .join(" ") || null,
    referral: str(referral?.name) ? [str(referral?.name), str(referral?.relation)].filter(Boolean).join(", ") : null,
    recipient: [str(old.recipientName), str(old.recipientTitle)].filter(Boolean).join(", ") || null,
  };
}

/** Stored answers, from any questionnaire, as today's. */
export function parseAnswers(raw: unknown): CoverLetterAnswers | null {
  const old = raw && typeof raw === "object" && ["whyCompany", "strengths", "recipientName"].some((k) => k in raw);
  const parsed = coverLetterAnswersSchema.safeParse(old ? upgradeAnswers(raw as Record<string, unknown>) : raw);
  return parsed.success ? withProofStory(parsed.data) : null;
}

/** The story and detail an older questionnaire asked for, moved into the match's "What happened?". */
function withProofStory(a: CoverLetterAnswers): CoverLetterAnswers {
  const told = [a.proofStory, a.proofDetail].filter(Boolean).join(" ");
  if (!told || !a.match || a.match.happened) return a;
  return { ...a, match: { ...a.match, happened: told.slice(0, COVER_LETTER_LIMITS.happened) }, proofStory: null, proofDetail: null };
}

/** What an agent (or the template) produces. */
export const generatedLetterSchema = z.object({
  /** From the greeting to the signed name: paragraphs separated by blank lines, plain text. */
  letter: text(COVER_LETTER_LIMITS.letter),
  approach: approachSchema,
  /** The skill's two alternative openings. */
  alternatives: z
    .array(z.object({ opening: z.enum(keys(OPENINGS)), text: text(COVER_LETTER_LIMITS.answer) }))
    .max(2)
    .default([]),
  talkingPoints: z.array(text(COVER_LETTER_LIMITS.talkingPoint)).max(COVER_LETTER_LIMITS.maxTalkingPoints).default([]),
});

export type AboutYou = z.infer<typeof aboutYouSchema>;
export type Approach = z.infer<typeof approachSchema>;
export type CoverLetterAnswers = z.infer<typeof coverLetterAnswersSchema>;
export type GeneratedLetter = z.infer<typeof generatedLetterSchema>;
export type WhyNowReason = keyof typeof WHY_NOW_REASONS;
export type OpeningKind = keyof typeof OPENINGS;

/** An application's cover letter, as stored. */
export type CoverLetter = {
  answers: CoverLetterAnswers;
  /** The letter, or null while the wizard is still being answered. */
  letter: string | null;
  approach: Approach | null;
  alternatives: GeneratedLetter["alternatives"];
  talkingPoints: string[];
  /** The About you answers the letter was written with, so later changes don't alter it. */
  aboutYou: AboutYou | null;
  generatedAt: string | null;
  /** When the user last edited the letter by hand. */
  editedAt: string | null;
};

export const EMPTY_ANSWERS: CoverLetterAnswers = coverLetterAnswersSchema.parse({});
