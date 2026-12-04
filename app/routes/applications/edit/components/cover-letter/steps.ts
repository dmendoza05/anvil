import type { AboutYou, CoverLetterAnswers } from "~/lib/cover-letter"
import type { MessageKey } from "~/lib/i18n"

/**
 * The cover-letter questionnaire's screens, in order. Each asks what only the
 * user knows, starting from chips Anvil suggests from the posting and resume.
 * About you comes first, only until it's been answered once.
 */

export type StepId = "about-you" | "why" | "proof" | "bring" | "gaps" | "words"

/** The parts of the letter the outline shows; each step feeds some of them. */
export type OutlinePart = "voice" | "opening" | "match" | "apart" | "value" | "closing"

export type Step = {
  id: StepId
  label: MessageKey
  required: boolean
  feeds: OutlinePart[]
}

export const STEPS: Step[] = [
  { id: "about-you", label: "coverLetter.steps.aboutYou", required: false, feeds: ["voice"] },
  { id: "why", label: "coverLetter.steps.why", required: true, feeds: ["opening", "closing"] },
  { id: "proof", label: "coverLetter.steps.proof", required: true, feeds: ["match"] },
  { id: "bring", label: "coverLetter.steps.bring", required: false, feeds: ["apart"] },
  { id: "gaps", label: "coverLetter.steps.gaps", required: false, feeds: ["value"] },
  { id: "words", label: "coverLetter.steps.words", required: false, feeds: ["voice", "opening"] },
]

/** The steps this user sees: About you only until it's been answered once. */
export function stepsFor(hasAboutYou: boolean): Step[] {
  return STEPS.filter((s) => s.id !== "about-you" || !hasAboutYou)
}

/** "Why this job" has an answer: how they found the company, why it matters, or a part of the job. */
export function whyAnswered(a: CoverLetterAnswers): boolean {
  return Boolean(a.foundVia || a.foundStory || a.roleParts.length || a.roleWhy)
}

/** "Your proof" has an answer: a pick, or the story of one. */
export function proofAnswered(a: CoverLetterAnswers): boolean {
  return a.proof.length > 0 || Boolean(a.proofStory)
}

/** Where to pick up: the first required step still unanswered, else the last. */
export function firstStep(about: AboutYou | null, answers: CoverLetterAnswers): StepId {
  if (!about) return "about-you"
  if (!whyAnswered(answers)) return "why"
  if (!proofAnswered(answers)) return "proof"
  return "words"
}
