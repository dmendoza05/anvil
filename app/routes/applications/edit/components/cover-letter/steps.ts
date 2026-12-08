import type { AboutYou, CoverLetterAnswers } from "~/lib/cover-letter"
import type { MessageKey } from "~/lib/i18n"

/**
 * The cover-letter questionnaire's screens, in order: one per part of
 * SKILL.md's template that needs the user (the opening, body paragraph 1,
 * body paragraph 2), each starting from what Anvil suggests from the posting
 * and resume. About you comes first, only until it's been answered once.
 */

export type StepId = "about-you" | "why" | "match" | "extra" | "write"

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
  { id: "match", label: "coverLetter.steps.match", required: true, feeds: ["match"] },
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

/** "Your strongest match" has an answer: a resume line, or their own account, for body paragraph 1. */
export function matchAnswered(a: CoverLetterAnswers): boolean {
  return Boolean(a.match?.bullet || a.match?.happened)
}

/** Whether a step has answers, for its progress bar. About you is judged by the caller. */
export function stepAnswered(id: Exclude<StepId, "about-you">, a: CoverLetterAnswers): boolean {
  switch (id) {
    case "why":
      return whyAnswered(a)
    case "match":
      return matchAnswered(a)
    case "extra":
      return Boolean(a.extra || a.gaps.length || a.onsite)
    case "write":
      return Boolean(a.referral || a.recipient)
  }
}

/** Blank answers the letter will fill from the resume alone, with the step that asks for each. */
export type ThinPart = { id: "roleWhy" | "body1" | "body2"; step: StepId }

export function thinParts(a: CoverLetterAnswers): ThinPart[] {
  const parts: ThinPart[] = []
  if (a.roleParts.length > 0 && !a.roleWhy) parts.push({ id: "roleWhy", step: "why" })
  // A resume line with nothing about what happened: the letter has only the line to go on.
  if (a.match?.bullet && !a.match.happened) parts.push({ id: "body1", step: "match" })
  if (a.extra && !a.extra.happened) parts.push({ id: "body2", step: "extra" })
  return parts
}

/** Where to pick up: the first required step still unanswered or not accepted, else the last. */
export function firstStep(about: AboutYou | null, answers: CoverLetterAnswers): StepId {
  if (!about) return "about-you"
  if (!whyAnswered(answers)) return "why"
  if (!matchAnswered(answers) || !answers.accepted.includes("match")) return "match"
  return "write"
}
