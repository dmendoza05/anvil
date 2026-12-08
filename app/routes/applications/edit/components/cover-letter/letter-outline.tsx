import { recipientParts, type AboutYou, type CoverLetterAnswers, type LinePick } from "~/lib/cover-letter"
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
 * The letter's skeleton beside the questions: which answer feeds which part,
 * with the parts this step fills highlighted and the empty ones dashed, so it's
 * plain what skipping a question costs.
 */
export function LetterOutline({
  answers,
  aboutYou,
  active,
  name,
  bulletLabel,
}: {
  answers: CoverLetterAnswers
  aboutYou: AboutYou | null
  /** The parts the current step feeds. */
  active: OutlinePart[]
  /** The sender's name, for the sign-off. */
  name: string
  bulletLabel: (bullet: string) => string
}) {
  const t = useT()
  const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ")
  // A body paragraph's experience: the resume bullet, then what the user wrote about it.
  const describe = (pick: LinePick | null) => [pick?.bullet ? bulletLabel(pick.bullet) : "", pick?.happened ?? ""]
  // Each part's lines, empty ones dropped.
  const lines = (...all: (string | null | undefined)[]) => all.filter((l): l is string => Boolean(l))

  const text: Record<OutlinePart, string[]> = {
    voice: lines(
      aboutYou?.writingSample
        ? t("coverLetter.outline.fromAboutYou", { voice: `“${aboutYou.writingSample}”` })
        : answers.voiceSample && `“${answers.voiceSample}”`,
    ),
    opening: lines(
      join(
        answers.referral && t("coverLetter.outline.referredBy", { name: answers.referral }),
        answers.foundVia && answers.foundVia !== "other" && t(`coverLetter.why.foundVia.${answers.foundVia}`),
        answers.foundStory,
      ),
    ),
    match: answers.match ? lines(...describe(answers.match)) : lines(answers.proofStory),
    extra: lines(
      ...describe(answers.extra),
      join(
        !answers.extra && answers.bringStory,
        ...answers.gaps,
        answers.gapsHow,
        answers.onsite && answers.onsite !== "omit" && t(`coverLetter.gaps.onsiteChoices.${answers.onsite}`),
      ),
    ),
    closing: lines(join(...answers.roleParts, answers.roleWhy)),
  }

  const recipient = recipientParts(answers.recipient).name

  return (
    <aside aria-labelledby="letter-outline" className="flex flex-col gap-3">
      <div>
        <h3 id="letter-outline" className="font-semibold">
          {t("coverLetter.outline.title")}
        </h3>
        <p className="text-xs text-muted-foreground">{t("coverLetter.outline.hint")}</p>
      </div>
      <div className="flex flex-col gap-2 rounded-lg bg-white px-4 py-8 text-[13px] leading-snug text-neutral-900 shadow-sm ring-1 ring-black/10 sm:px-10 sm:py-10">
        <p className="text-neutral-600">
          {recipient ? t("coverLetter.outline.dear", { name: recipient }) : t("coverLetter.outline.dearHiringManager")}
        </p>
        <ol className="flex flex-col gap-2">
          {PARTS.map((part) => {
            const isActive = active.includes(part.id)
            const value = text[part.id]
            return (
              <li
                key={part.id}
                aria-current={isActive ? "step" : undefined}
                className={`flex flex-col gap-0.5 rounded-[10px] px-3 py-2.5 ${
                  isActive
                    ? "border border-[#b8dccb] bg-[#eef6f2]"
                    : value.length > 0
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
                {value.length > 0 ? (
                  value.map((line, i) => (
                    <span key={i} className="line-clamp-3">
                      {line}
                    </span>
                  ))
                ) : (
                  <span className="text-neutral-500">{t("coverLetter.outline.empty")}</span>
                )}
              </li>
            )
          })}
        </ol>
        <p className="whitespace-pre-line text-neutral-600">{t("coverLetter.outline.signOff", { name })}</p>
      </div>
    </aside>
  )
}
