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

/**
 * Whether a step has answers, for its progress bar. Gaps with nothing to
 * address counts as answered; About you is judged by the caller.
 */
export function stepAnswered(id: Exclude<StepId, "about-you">, a: CoverLetterAnswers, hasGaps: boolean): boolean {
  switch (id) {
    case "why":
      return whyAnswered(a)
    case "proof":
      return proofAnswered(a)
    case "bring":
      return a.bring.length > 0 || Boolean(a.bringStory)
    case "gaps":
      return !hasGaps || a.gaps.length > 0 || a.onsite !== null
    case "words":
      return Boolean(a.voiceSample || a.referral || a.recipient)
  }
}

/** The parts the letter fills from the resume alone when they're blank, with the step that asks for each. */
export type ThinPart = { id: "roleWhy" | "story" | "detail" | "bring"; step: StepId }

export function thinParts(a: CoverLetterAnswers): ThinPart[] {
  const parts: ThinPart[] = []
  if (a.roleParts.length > 0 && !a.roleWhy) parts.push({ id: "roleWhy", step: "why" })
  if (!a.proofStory) parts.push({ id: "story", step: "proof" })
  if (!a.proofDetail) parts.push({ id: "detail", step: "proof" })
  if (!a.bringStory) parts.push({ id: "bring", step: "bring" })
  return parts
}

/** Where to pick up: the first required step still unanswered, else the last. */
export function firstStep(about: AboutYou | null, answers: CoverLetterAnswers): StepId {
  if (!about) return "about-you"
  if (!whyAnswered(answers)) return "why"
  if (!proofAnswered(answers)) return "proof"
  return "words"
}
