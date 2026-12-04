import type { AboutYou, CoverLetterAnswers } from "~/lib/cover-letter"

/**
 * The cover-letter wizard's screens, in order. Each asks only what only the
 * user knows; what Anvil can work out (the strongest bullets, the missing
 * keywords, the tone) comes prefilled or is guessed on the review screen.
 */

export type StepId = "about-you" | "why-company" | "best-match" | "gaps" | "recipient" | "review"

export type Step = {
  id: StepId
  /** In the step list. */
  label: string
  /** The question, as the screen's heading. */
  title: string
  /** "Why we ask": what the answer does for the letter. */
  why: string
  required?: boolean
}

export const STEPS: Step[] = [
  {
    id: "about-you",
    label: "About you",
    title: "First, a little about you",
    why: "You answer these once: every cover letter reuses them, and you can change them on the Master Resume page. They make the letter sound like you and answer “why now”.",
  },
  {
    id: "why-company",
    label: "Why this company",
    title: "What draws you to this company?",
    why: "Letters that show you know the company stand out most, and Anvil can't look them up. One or two specific things are enough: a product, a launch, their mission, something in the posting.",
    required: true,
  },
  {
    id: "best-match",
    label: "Your best match",
    title: "Which of your accomplishments fit this job best?",
    why: "The letter's main paragraph ties your strongest experience to what they need most. Anvil picked the bullets that name the most of the posting's keywords; one with a number makes the strongest case.",
  },
  {
    id: "gaps",
    label: "Gaps",
    title: "Anything the posting asks for that your resume doesn't show?",
    why: "Addressing a gap head-on, without apologizing, reads better than leaving the recruiter to wonder. Pick up to two that matter; skip the rest.",
  },
  {
    id: "recipient",
    label: "Recipient",
    title: "Who's it to?",
    why: "A name makes the letter personal. Without one it opens “Dear Hiring Manager,” (never “To Whom It May Concern”). A referral goes first: it's the strongest opening there is.",
  },
  {
    id: "review",
    label: "Review",
    title: "Check your answers",
    why: "Anvil guessed the letter's tone and approach from the posting. Change anything that's off.",
  },
]

/** The steps this user sees: About you only until it's been answered once. */
export function stepsFor(hasAboutYou: boolean): Step[] {
  return STEPS.filter((s) => s.id !== "about-you" || !hasAboutYou)
}

/** Where to pick up: the first required step still unanswered, else the review. */
export function firstStep(about: AboutYou | null, answers: CoverLetterAnswers): StepId {
  if (!about) return "about-you"
  if (!answers.whyCompany) return "why-company"
  return "review"
}
