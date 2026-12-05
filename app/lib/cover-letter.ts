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
  talkingPoint: 400,
  maxTalkingPoints: 5,
} as const;

// ---------- choices ----------

export const VOICE_AXES = {
  formality: ["formal", "conversational"],
  energy: ["reserved", "enthusiastic"],
  style: ["concise", "storytelling"],
} as const;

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

export const voiceSchema = z.object({
  formality: z.enum(VOICE_AXES.formality).nullable().default(null),
  energy: z.enum(VOICE_AXES.energy).nullable().default(null),
  style: z.enum(VOICE_AXES.style).nullable().default(null),
});

/** Answered once and reused in every letter. Kept apart from the profile, so it never prints on a resume. */
export const aboutYouSchema = z.object({
  voice: voiceSchema.default({ formality: null, energy: null, style: null }),
  whyNow: z.array(z.enum(keys(WHY_NOW_REASONS))).max(3).default([]),
  whyNowNote: optionalText(COVER_LETTER_LIMITS.shortAnswer),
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
 * The questionnaire's answers for one application. Everything is optional
 * until the letter is written; lists keep the order the user picked in, and
 * the first two lead the letter ("2 works best").
 */
export const coverLetterAnswersSchema = z.object({
  // 1. Why this job
  foundVia: z.enum(FOUND_VIA).nullable().default(null),
  /** What happened, and why it matters to them. */
  foundStory: optionalText(COVER_LETTER_LIMITS.answer),
  /** The job's duties they're drawn to (the chips' text, or their own words). */
  roleParts: z.array(text(COVER_LETTER_LIMITS.shortAnswer)).max(8).default([]),
  roleWhy: optionalText(COVER_LETTER_LIMITS.answer),
  // 2. Your proof
  /** Resume bullets (their text) to lead with, or a story that isn't on the resume. */
  proof: z
    .array(z.union([z.object({ bullet: text(COVER_LETTER_LIMITS.answer) }), z.object({ notOnResume: z.literal(true) })]))
    .max(8)
    .default([]),
  /** The story behind the first pick. */
  proofStory: optionalText(COVER_LETTER_LIMITS.answer),
  /** A detail only they'd know: a name, a number, something someone said. */
  proofDetail: optionalText(COVER_LETTER_LIMITS.answer),
  // 3. What you bring
  bring: z
    .array(z.union([z.object({ kind: z.enum(BRING_KINDS) }), z.object({ careerChange: text(COVER_LETTER_LIMITS.shortAnswer) })]))
    .max(6)
    .default([]),
  bringStory: optionalText(COVER_LETTER_LIMITS.answer),
  // 4. Gaps and fit
  /** Requirements the resume doesn't show that they chose to address (the chips' labels). */
  gaps: z.array(text(COVER_LETTER_LIMITS.shortAnswer)).max(8).default([]),
  /** How they've used them or started learning them; null: lean on what transfers. */
  gapsHow: optionalText(COVER_LETTER_LIMITS.answer),
  onsite: z.enum(ONSITE).nullable().default(null),
  // 5. In your words
  /** "Why should they talk to you?", written like a text to a friend: how they sound. */
  voiceSample: optionalText(COVER_LETTER_LIMITS.answer),
  /** Who referred them, and how they know them. */
  referral: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  /** "Jane Doe, Engineering Manager": the reader's name and title. */
  recipient: optionalText(COVER_LETTER_LIMITS.shortAnswer),
});

export type ProofPick = z.infer<typeof coverLetterAnswersSchema>["proof"][number];
export type BringPick = z.infer<typeof coverLetterAnswersSchema>["bring"][number];

/** "Jane Doe, Engineering Manager" → name and title. */
export function recipientParts(recipient: string | null): { name: string | null; title: string | null } {
  if (!recipient) return { name: null, title: null };
  const [name, ...rest] = recipient.split(",");
  return { name: name.trim() || null, title: rest.join(",").trim() || null };
}

/** The bullets picked as proof, in order (stories not on the resume left out). */
export function proofBullets(answers: Pick<CoverLetterAnswers, "proof">): string[] {
  return answers.proof.flatMap((p) => ("bullet" in p ? [p.bullet] : []));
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

/** Stored answers, from either questionnaire, as today's. */
export function parseAnswers(raw: unknown): CoverLetterAnswers | null {
  const old = raw && typeof raw === "object" && ["whyCompany", "strengths", "recipientName"].some((k) => k in raw);
  const parsed = coverLetterAnswersSchema.safeParse(old ? upgradeAnswers(raw as Record<string, unknown>) : raw);
  return parsed.success ? parsed.data : null;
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

export type Voice = z.infer<typeof voiceSchema>;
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
