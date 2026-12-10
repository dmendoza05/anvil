import type { AboutYou, CoverLetterAnswers, JobBaseLetter } from "~/lib/cover-letter"
import type { MessageKey } from "~/lib/i18n"

/**
 * The cover-letter questionnaire's screens, in order: one per part of
 * SKILL.md's template that needs the user (the opening, body paragraph 1,
 * body paragraph 2). The body paragraphs are the user's own stories. About you comes first, only until it's been answered once.
 */

export type StepId = "about-you" | "why" | "draw-on" | "match" | "extra" | "write"

/** The parts of the letter the outline shows; each step feeds some of them. */
export type OutlinePart = "voice" | "opening" | "match" | "extra" | "closing"

export type Step = {
  id: StepId
  label: MessageKey
  required: boolean
  feeds: OutlinePart[]
}

export const STEPS: Step[] = [
  { id: "about-you", label: "coverLetter.steps.aboutYou", required: false, feeds: ["voice"] },
  { id: "why", label: "coverLetter.steps.why", required: true, feeds: ["opening", "closing"] },
  { id: "draw-on", label: "coverLetter.steps.drawOn", required: false, feeds: ["match", "extra"] },
  { id: "match", label: "coverLetter.steps.match", required: false, feeds: ["match"] },
  { id: "extra", label: "coverLetter.steps.extra", required: false, feeds: ["extra"] },
  { id: "write", label: "coverLetter.steps.write", required: false, feeds: ["opening"] },
]

/** The steps this user sees: About you until it's been answered once. */
export function stepsFor(hasAboutYou: boolean): Step[] {
  return STEPS.filter((s) => s.id !== "about-you" || !hasAboutYou)
}

/** "Why this job" has an answer: how they found the company, why it matters, or a part of the job. */
export function whyAnswered(a: CoverLetterAnswers): boolean {
  return Boolean(a.foundVia || a.foundStory || a.roleParts.length || a.roleWhy)
}

/**
 * Whether the base letter fills a body paragraph left blank: body 1 with an achievement, body 2
 * with a second achievement or its own drafted paragraph.
 */
export function baseCovers(part: "body1" | "body2", base: JobBaseLetter | null): boolean {
  const stories = base?.stories.length ?? 0
  return part === "body1" ? stories > 0 : stories > 1 || Boolean(base?.frame.extra)
}

/**
 * Whether a step has answers, for its progress bar. About you is judged by the caller. Match and
 * What else you bring also count when the base letter covers them, left blank on purpose.
 */
export function stepAnswered(id: Exclude<StepId, "about-you">, a: CoverLetterAnswers, base: JobBaseLetter | null): boolean {
  switch (id) {
    case "why":
      return whyAnswered(a)
    case "draw-on":
      return Object.values(a.drawOn ?? {}).some((picks) => picks.length > 0)
    case "match":
      return Boolean(a.match) || baseCovers("body1", base)
    case "extra":
      return Boolean(a.extra || a.gaps.length || a.onsite) || baseCovers("body2", base)
    case "write":
      return Boolean(a.referral || a.recipient)
  }
}

/** Blank answers the base letter doesn't cover, filled from the resume alone, with the step that asks for each. */
export type ThinPart = { id: "roleWhy" | "body1" | "body2"; step: StepId }

export function thinParts(a: CoverLetterAnswers, base: JobBaseLetter | null): ThinPart[] {
  const parts: ThinPart[] = []
  if (a.roleParts.length > 0 && !a.roleWhy) parts.push({ id: "roleWhy", step: "why" })
  if (!a.match && !baseCovers("body1", base)) parts.push({ id: "body1", step: "match" })
  if (!a.extra && !baseCovers("body2", base)) parts.push({ id: "body2", step: "extra" })
  return parts
}

/** Where to pick up: the first of the opening and body 1 still unanswered (the base letter can cover body 1), else the last. */
export function firstStep(about: AboutYou | null, answers: CoverLetterAnswers, base: JobBaseLetter | null): StepId {
  if (!about) return "about-you"
  if (!whyAnswered(answers)) return "why"
  if (!answers.match && !baseCovers("body1", base)) return "match"
  return "write"
}
