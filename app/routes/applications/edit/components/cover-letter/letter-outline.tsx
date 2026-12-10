import { recipientParts, type AboutYou, pickedStory, secondStory, storyForLetter, type CoverLetterAnswers, type JobBaseLetter } from "~/lib/cover-letter"
import { WithBlanks } from "~/components/cover-letter/with-blanks"
import { useT, type MessageKey } from "~/lib/i18n"
import type { OutlinePart } from "./steps"

const PARTS: { id: OutlinePart; label: MessageKey }[] = [
  { id: "voice", label: "coverLetter.outline.parts.voice" },
  { id: "opening", label: "coverLetter.outline.parts.opening" },
  { id: "match", label: "coverLetter.outline.parts.match" },
  { id: "extra", label: "coverLetter.outline.parts.extra" },
  { id: "closing", label: "coverLetter.outline.parts.closing" },
]

/**
 * What each part of the letter starts from: its base letter piece, if any (with its [blanks]),
 * the line of this job's answers that fills or adds to it, and a note saying which. Text typed
 * for this job replaces a base paragraph. The parts this step fills are highlighted and the empty
 * ones dashed, so it's plain what skipping a question costs.
 */

/** Where a part's text comes from. */
type Source = "base" | "story" | "filled" | "yours" | "answers"

type PartView = {
  source: Source | null
  /** The base letter's text for this part, with its [blanks]. */
  base: string | null
  /** The achievement the base text tells, for the "story" source. */
  story?: string
  /** This job's answers, shown under the base text (or alone without one). */
  lines: string[]
}
export function LetterOutline({
  answers,
  aboutYou,
  baseLetter,
  active,
  name,
}: {
  answers: CoverLetterAnswers
  aboutYou: AboutYou | null
  baseLetter: JobBaseLetter | null
  /** The parts the current step feeds. */
  active: OutlinePart[]
  /** The sender's name, for the sign-off. */
  name: string
}) {
  const t = useT()
  const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ")
  // Each part's lines, empty ones dropped.
  const lines = (...all: (string | null | undefined)[]) => all.filter((l): l is string => Boolean(l))

  /** A base piece, filled in by `answers` when there are any. */
  const fromBase = (base: string, answers: string): PartView => ({
    source: answers ? "filled" : "base",
    base,
    lines: answers ? [t("coverLetter.outline.fills", { answers })] : [],
  })
  /** Answers alone, with no base piece to fill. */
  const fromAnswers = (answers: string): PartView => ({ source: answers ? "answers" : null, base: null, lines: lines(answers) })
  /** Body paragraphs: what was typed for this job, else the achievement's base paragraph. */
  const body = (own: string | null | undefined, story: { label: string; text: string; paragraph: string | null } | null, frame?: string | null): PartView =>
    own
      ? { source: "yours", base: null, lines: [own] }
      : story
        ? { source: "story", base: storyForLetter(story), story: story.label, lines: [] }
        : frame
          ? { source: "base", base: frame, lines: [] }
          : { source: null, base: null, lines: [] }

  const openingAnswers = join(
    answers.referral && t("coverLetter.outline.referredBy", { name: answers.referral }),
    answers.foundVia && answers.foundVia !== "other" && t(`coverLetter.why.foundVia.${answers.foundVia}`),
    answers.foundStory,
  )
  const closingAnswers = join(...answers.roleParts, answers.roleWhy)
  const added = join(
    ...answers.gaps,
    answers.gapsHow,
    answers.onsite && answers.onsite !== "omit" && t(`coverLetter.gaps.onsiteChoices.${answers.onsite}`),
  )
  const extra = body(
    answers.extra ?? answers.bringStory,
    secondStory(baseLetter, answers.baseStory, answers.secondBaseStory),
    baseLetter?.frame.extra,
  )

  const view: Record<OutlinePart, PartView> = {
    voice: {
      source: null,
      base: null,
      lines: lines(
        aboutYou?.writingSample
          ? t("coverLetter.outline.fromAboutYou", { voice: `“${aboutYou.writingSample}”` })
          : answers.voiceSample && `“${answers.voiceSample}”`,
      ),
    },
    opening: baseLetter?.frame.opening ? fromBase(baseLetter.frame.opening, openingAnswers) : fromAnswers(openingAnswers),
    match: body(answers.match ?? answers.proofStory, pickedStory(baseLetter, answers.baseStory)),
    extra: { ...extra, lines: [...extra.lines, ...(added ? [t("coverLetter.outline.adds", { items: added })] : [])] },
    closing: baseLetter?.frame.closing ? fromBase(baseLetter.frame.closing, closingAnswers) : fromAnswers(closingAnswers),
  }
  const sourceLabel = (part: PartView) =>
    part.source === "story"
      ? t("coverLetter.outline.source.story", { title: part.story ?? "" })
      : part.source && t(`coverLetter.outline.source.${part.source}`)

  const recipient = recipientParts(answers.recipient).name

  return (
    <aside aria-labelledby="letter-outline" className="flex flex-col gap-3">
      <div>
        <h3 id="letter-outline" className="font-semibold">
          {t("coverLetter.outline.title")}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t(baseLetter?.stories.length ? "coverLetter.outline.hintBase" : "coverLetter.outline.hint")}
        </p>
      </div>
      <div className="flex flex-col gap-2 rounded-lg bg-white px-4 py-8 text-[13px] leading-snug text-neutral-900 shadow-sm ring-1 ring-black/10 sm:px-10 sm:py-10">
        <p className="text-neutral-600">
          {recipient ? t("coverLetter.outline.dear", { name: recipient }) : t("coverLetter.outline.dearHiringManager")}
        </p>
        <ol className="flex flex-col gap-2">
          {PARTS.map((part) => {
            const isActive = active.includes(part.id)
            const value = view[part.id]
            const filled = Boolean(value.base) || value.lines.length > 0
            return (
              <li
                key={part.id}
                aria-current={isActive ? "step" : undefined}
                className={`flex flex-col gap-0.5 rounded-[10px] px-3 py-2.5 ${
                  isActive
                    ? "border border-[#b8dccb] bg-[#eef6f2]"
                    : filled
                      ? "border border-neutral-200 bg-white"
                      : "border border-dashed border-neutral-300"
                }`}
              >
                <span
                  className={`text-[11px] font-semibold uppercase ${isActive ? "text-[#0d5c43]" : "text-neutral-600"}`}
                >
                  {isActive
                    ? t("coverLetter.outline.fromThisStep", {
                        part: t(part.label),
                      })
                    : t(part.label)}
                </span>
                {value.source && part.id !== "voice" && (
                  <span className="text-[11px] text-neutral-500">{sourceLabel(value)}</span>
                )}
                {value.base && (
                  <span className="whitespace-pre-line">
                    <WithBlanks text={value.base} />
                  </span>
                )}
                {value.lines.map((line, i) => (
                  <span key={i} className={`line-clamp-3 ${value.base ? "text-neutral-600" : ""}`}>
                    {line}
                  </span>
                ))}
                {!filled && <span className="text-neutral-500">{t("coverLetter.outline.empty")}</span>}
              </li>
            )
          })}
        </ol>
        <p className="whitespace-pre-line text-neutral-600">{t("coverLetter.outline.signOff", { name })}</p>
      </div>
    </aside>
  )
}
