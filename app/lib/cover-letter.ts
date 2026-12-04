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
  maxStrengths: 3,
  maxGaps: 2,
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

/** What the agent decided (or the user picked on the review screen) about the letter's approach. */
export const approachSchema = z.object({ ...approachFields, stage: approachFields.stage.default(null) });

/** The wizard's answers for one application. Everything is optional until the letter is generated. */
export const coverLetterAnswersSchema = z.object({
  whyCompany: optionalText(COVER_LETTER_LIMITS.answer),
  usesProduct: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  /** Resume bullets (their text) to lead with, picked in the wizard. */
  strengths: z.array(text(COVER_LETTER_LIMITS.answer)).max(COVER_LETTER_LIMITS.maxStrengths).default([]),
  /**
   * Missing keywords from the job match the user chose to address, with how
   * (null: they didn't say, so lean on transferable experience from the resume).
   */
  gaps: z
    .array(z.object({ keyword: text(COVER_LETTER_LIMITS.shortAnswer), response: optionalText(COVER_LETTER_LIMITS.answer) }))
    .max(COVER_LETTER_LIMITS.maxGaps)
    .default([]),
  recipientName: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  recipientTitle: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  referral: z
    .object({ name: text(COVER_LETTER_LIMITS.shortAnswer), relation: optionalText(COVER_LETTER_LIMITS.shortAnswer) })
    .nullable()
    .default(null),
  /** Changes the user made on the review screen; anything left out is the agent's call. */
  approach: z.object(approachFields).partial().default({}),
});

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
