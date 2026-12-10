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
  /** A body paragraph's story. */
  happened: 2000,
  /** A resume line picked as proof: as long as a project description can be. */
  bullet: 2000,
  maxStories: 10,
  /** Words the base letter may use (blanks not counted), leaving room in a one-page letter for what each job adds. */
  baseWords: 300,
  /** Words each piece of the base letter's draft may use (blanks not counted): a one-page letter's share. */
  pieceWords: { opening: 70, paragraph: 120, closing: 70 },
  maxAvoidWords: 20,
  avoidWord: 40,
  /** About you's voice: short traits of the user's writing style. */
  maxVoiceTraits: 5,
  voiceTrait: 160,
  talkingPoint: 400,
  maxTalkingPoints: 5,
} as const;

// ---------- choices ----------

/**
 * How far a letter lifts the style of the user's writing sample, which is
 * casual on purpose (an email, a message): SKILL.md's tone is "confident but
 * not arrogant, personalized but professional".
 */
export const POLISH = {
  sample: "Close to my sample",
  polished: "A bit more polished",
  professional: "Fully professional",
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
  "recent-graduate": "Recent graduate",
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
 * Answered once and reused in every letter: how the user sounds, not what
 * they did (that's the resume and its bullet notes). Kept apart from the
 * profile, so it never prints on a resume.
 */
export const aboutYouSchema = z.object({
  writingSample: optionalText(COVER_LETTER_LIMITS.writingSample),
  /** How polished letters sound next to the sample. */
  polish: z.enum(keys(POLISH)).default("polished"),
  /** Traits of the user's style, described from the sample by an AI agent and edited by the user. */
  voice: z.preprocess(
    // A trait the user added and left empty is dropped, not an error.
    (v) => (Array.isArray(v) ? v.filter((x) => typeof x !== "string" || x.trim()) : v),
    z
      .array(z.string().trim().min(1).max(COVER_LETTER_LIMITS.voiceTrait))
      .max(COVER_LETTER_LIMITS.maxVoiceTraits)
      .default([]),
  ),
  avoidWords: z
    .array(z.string().trim().min(1).max(COVER_LETTER_LIMITS.avoidWord))
    .max(COVER_LETTER_LIMITS.maxAvoidWords)
    .default([]),
  /** Older About you: a story in the user's words, with no resume line. No longer asked. */
  story: optionalText(COVER_LETTER_LIMITS.story),
});

const asSentence = (part: string) => (/[.!?。！？]$/.test(part) ? part : `${part}.`);

/** Where an achievement happened: how it's listed, and how a sentence starts ("At Globex"). */
const placeSchema = z.object({
  label: text(COVER_LETTER_LIMITS.shortAnswer),
  lead: text(COVER_LETTER_LIMITS.shortAnswer),
});
export type Place = z.infer<typeof placeSchema>;

/**
 * An achievement to reuse (the app's name for what the code calls a story):
 * SKILL.md's "[Your Exact Experience] + [Specific Result]". The need it answers
 * comes from each posting.
 */
export const storySchema = z.preprocess(
  (raw) => {
    // Earlier entries asked for the problem, and called the result what changed.
    const old = raw as {
      id?: string;
      title?: string | null;
      problem?: string | null;
      did?: string;
      changed?: string | null;
      result?: string | null;
    } | null;
    if (!old) return raw;
    // Achievements used to be required to have a name, and jobs picked them by it: it's their id.
    const withId = old.id || !old.title ? old : { ...old, id: old.title };
    if (old.problem === undefined && old.changed === undefined) return withId;
    const did = [old.problem && asSentence(old.problem), old.did]
      .filter(Boolean)
      .join(" ")
      .slice(0, COVER_LETTER_LIMITS.story);
    return { ...withId, did, result: old.result ?? old.changed };
  },
  z.object({
    /** What a job's pick (answers.baseStory) points to; stays when the achievement is reworded. */
    id: text(COVER_LETTER_LIMITS.shortAnswer),
    /** An optional short name; without one, the achievement goes by its first words. */
    title: optionalText(COVER_LETTER_LIMITS.shortAnswer),
    where: placeSchema.nullable().default(null),
    did: text(COVER_LETTER_LIMITS.story),
    result: optionalText(COVER_LETTER_LIMITS.story),
  }),
);
export type Story = z.infer<typeof storySchema>;

/** How an achievement is listed: its name, else the first words of what the user did. */
export function storyLabel(story: { title: string | null; did: string }): string {
  if (story.title) return story.title;
  const words = story.did.trim().split(/\s+/);
  const start = words.slice(0, 6).join(" ").replace(/[.,;:!?]+$/, "");
  return words.length > 6 || start.length < story.did.trim().replace(/[.!?]+$/, "").length ? `${start}…` : start;
}

/** The achievement as sentences, starting with where it happened when that reads well. */
export function storyText(story: Story): string {
  // "At Globex, I built…" works; "At Globex, Built…" doesn't, so only before "I".
  const did = story.where && /^I\b/.test(story.did) ? `${story.where.lead}, ${story.did}` : story.did;
  return [did, story.result]
    .filter((part): part is string => Boolean(part))
    .map(asSentence)
    .join(" ");
}

/**
 * One piece of the base letter's draft. `from` fingerprints what it was written from (its story and
 * About you), to tell when it's out of date; `edited` when the user changed it by hand, so a redraft
 * keeps it.
 */
const draftPieceSchema = z.object({
  text: z.string().max(COVER_LETTER_LIMITS.happened),
  from: z.string().max(64),
  edited: z.boolean().default(false),
});
export type DraftPiece = z.infer<typeof draftPieceSchema>;
export type BaseDraft = NonNullable<z.infer<typeof baseLetterObject>["draft"]>;

/** The greeting, and body 2 when there's no second story: the same in every base letter. */
export const DRAFT_GREETING = "Dear [Hiring manager name],";
export const DRAFT_NO_SECOND = "[More value you bring, or a gap and how you're closing it]";

const baseLetterObject = z.object({
  stories: z
    .array(storySchema)
    .max(COVER_LETTER_LIMITS.maxStories)
    .refine((all) => new Set(all.map((s) => s.id)).size === all.length, "Each achievement needs its own id.")
    .refine((all) => {
      const named = all.flatMap((s) => (s.title ? [s.title] : []));
      return new Set(named).size === named.length;
    }, "Give each achievement a different name.")
    .default([]),
  /**
   * The letter AI drafted from the stories and About you, in pieces a job's letter is put
   * together from: the opening, the closing, and one body paragraph per story (by its id). What's
   * about one job stays as [blanks]. A draft saved as one text (the first version) is dropped.
   */
  draft: z.preprocess(
    (raw) => (raw && typeof raw === "object" && "text" in raw ? null : raw),
    z
      .object({
        opening: draftPieceSchema.nullable().default(null),
        closing: draftPieceSchema.nullable().default(null),
        /** Body 2 when the letter has no second achievement: written by the user, or by AI from what they asked. */
        extra: draftPieceSchema.nullable().default(null),
        paragraphs: z.record(z.string(), draftPieceSchema).default({}),
      })
      .nullable()
      .default(null),
  ),
});

/**
 * The base letter, written once on the Cover letter page: parts any job's
 * letter can start from. Why this company stays out, so it's never reused.
 * "[company]" and "[role]" stand for the job's.
 */
export const baseLetterSchema = z.preprocess((raw) => {
  // The first version held a single story as text.
  const old = raw as { story?: unknown; stories?: unknown } | null;
  if (!old || typeof old.story !== "string" || old.stories) return raw;
  return { ...old, stories: [{ id: "first", title: null, did: old.story.slice(0, COVER_LETTER_LIMITS.story) }] };
}, baseLetterObject);
export type BaseLetter = z.infer<typeof baseLetterSchema>;
export const EMPTY_BASE_LETTER: BaseLetter = baseLetterSchema.parse({});

/**
 * A letter put together from the draft's pieces, from the greeting to the signed name: the opening,
 * the paragraphs of the stories given (body 1, then body 2, else the extra paragraph or a blank for it),
 * the closing.
 * Missing pieces are left out.
 */
export function letterFromDraft(
  draft: {
    opening: { text: string } | null
    closing: { text: string } | null
    extra: { text: string } | null
    paragraphs: Record<string, { text: string }>
  },
  storyIds: string[],
  name: string,
): string[] {
  const [first, second] = storyIds.map((id) => draft.paragraphs[id]?.text).filter(Boolean);
  return [
    DRAFT_GREETING,
    draft.opening?.text,
    first,
    second ?? (first ? (draft.extra?.text ?? DRAFT_NO_SECOND) : undefined),
    draft.closing?.text,
    `Sincerely,\n${name}`,
  ].filter((p): p is string => Boolean(p?.trim()));
}

/** How far the base letter's draft is along, for a job's letter to start from it. */
export type BaseDraftState = "none" | "behind" | "ready";

/**
 * "none" before anything is drafted, "behind" when a piece is out of date (the user's edits aside)
 * or an achievement has no paragraph yet, else "ready".
 */
export function baseDraftState(
  view: {
    opening: { stale: boolean } | null
    closing: { stale: boolean } | null
    extra: { stale: boolean; edited: boolean } | null
    paragraphs: Record<string, { stale: boolean }>
    missing: string[]
  } | null,
): BaseDraftState {
  if (!view) return "none";
  const behind =
    view.missing.length > 0 ||
    [view.opening, view.closing, ...Object.values(view.paragraphs)].some((p) => !p || p.stale) ||
    Boolean(view.extra?.stale && !view.extra.edited);
  return behind ? "behind" : "ready";
}

/**
 * The base letter as one job sees it, [company] and [role] filled: each story as text with its
 * drafted paragraph (null if none yet), and the draft's opening, closing and extra body 2.
 */
export type JobBaseLetter = Omit<BaseLetter, "stories" | "draft"> & {
  /** `label` is how it's listed (storyLabel), `where` the place's label. */
  stories: { id: string; label: string; where: string | null; text: string; paragraph: string | null }[];
  frame: { opening: string | null; closing: string | null; extra: string | null };
};

export function baseLetterFor(base: BaseLetter, company: string, role: string): JobBaseLetter {
  // "Inc." ending a sentence keeps one period.
  const fill = (v: string) =>
    v
      .replace(/\[company\](\.?)/gi, (_, dot: string) => (company.endsWith(".") ? company : company + dot))
      .replace(/\[role\]/gi, () => role);
  const { draft, ...rest } = base;
  const piece = (p: { text: string } | null | undefined) => (p ? fill(p.text) : null);
  return {
    ...rest,
    stories: base.stories.map((s) => ({
      id: s.id,
      label: fill(storyLabel(s)),
      where: s.where?.label ?? null,
      text: fill(storyText(s)),
      paragraph: piece(draft?.paragraphs[s.id]),
    })),
    frame: { opening: piece(draft?.opening), closing: piece(draft?.closing), extra: piece(draft?.extra) },
  };
}

/** The story for a job: the one picked, else the first (put the closest match first). */
export function pickedStory(base: JobBaseLetter | null | undefined, id: string | null) {
  return base?.stories.find((s) => s.id === id) ?? base?.stories[0] ?? null;
}

/**
 * The story for the second body paragraph: the one picked for it (`secondId`), else the next one
 * after body 1's (the next closest match).
 */
export function secondStory(base: JobBaseLetter | null | undefined, id: string | null, secondId: string | null = null) {
  const first = pickedStory(base, id);
  return (
    base?.stories.find((s) => s.id === secondId && s !== first) ?? base?.stories.find((s) => s !== first) ?? null
  );
}

/** A story's words for a letter: its drafted paragraph, else its notes. */
export function storyForLetter(story: { text: string; paragraph: string | null } | null | undefined): string | null {
  return story ? (story.paragraph ?? story.text) : null;
}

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

/** The kinds of resume facts the user can point a letter at ("What to draw on"). */
export const DRAW_ON_GROUPS = ["roles", "projects", "education", "skills", "other"] as const;
const picks = z.array(text(COVER_LETTER_LIMITS.shortAnswer)).max(100).default([]);
export const drawOnSchema = z.object({ roles: picks, projects: picks, education: picks, skills: picks, other: picks });
export type DrawOn = z.infer<typeof drawOnSchema>;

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
  /** The resume facts to lean on; null: not chosen, so the writer picks. */
  drawOn: drawOnSchema.nullable().default(null),
  // 2. Your strongest match: body paragraph 1, [Their Need] + [Your Experience] + [Result]
  /** The requirement they chose to answer; null: the posting's primary one. */
  need: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  /** A time they did what `need` asks for, in their own words; null: take a point from the resume. */
  match: optionalText(COVER_LETTER_LIMITS.happened),
  /** The base letter story to use, by title; null: the closest to the posting. */
  baseStory: optionalText(COVER_LETTER_LIMITS.shortAnswer),
  // 3. What else you bring: body paragraph 2, another story, the gaps and on-site work
  /** What they should know that the resume doesn't say, in their own words. */
  extra: optionalText(COVER_LETTER_LIMITS.happened),
  /** The base letter story for body 2, by id; null: the next closest to the posting. */
  secondBaseStory: optionalText(COVER_LETTER_LIMITS.shortAnswer),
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
 * Answers saved while the body paragraphs were resume lines with "What
 * happened?" (one ordered list of picks at first): what the user wrote is kept
 * as their story, and the picked line is dropped.
 */
function upgradePicks(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const { proof, ...answers } = raw as Record<string, unknown>;
  const story = (pick: unknown) =>
    pick && typeof pick === "object" ? ((pick as { happened?: unknown }).happened ?? null) : pick;
  const [first, second] = Array.isArray(proof) ? proof : [];
  return { ...answers, match: story(answers.match ?? first), extra: story(answers.extra ?? second) };
}

export const coverLetterAnswersSchema = z.preprocess(upgradePicks, answersObject);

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

/** The story and detail an older questionnaire asked for, moved into body 1's story. */
function withProofStory(a: CoverLetterAnswers): CoverLetterAnswers {
  const told = [a.proofStory, a.proofDetail].filter(Boolean).join(" ");
  if (!told || a.match) return a;
  return { ...a, match: told.slice(0, COVER_LETTER_LIMITS.happened), proofStory: null, proofDetail: null };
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
export type Polish = keyof typeof POLISH;
export type Approach = z.infer<typeof approachSchema>;
export type CoverLetterAnswers = z.infer<typeof coverLetterAnswersSchema>;
export type GeneratedLetter = z.infer<typeof generatedLetterSchema>;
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
