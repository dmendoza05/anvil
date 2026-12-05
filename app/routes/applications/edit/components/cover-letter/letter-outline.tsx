import { recipientParts, type AboutYou, type CoverLetterAnswers } from "~/lib/cover-letter"
import { useT, type MessageKey } from "~/lib/i18n"
import type { OutlinePart } from "./steps"

const PARTS: { id: OutlinePart; label: MessageKey }[] = [
  { id: "voice", label: "coverLetter.outline.parts.voice" },
  { id: "opening", label: "coverLetter.outline.parts.opening" },
  { id: "match", label: "coverLetter.outline.parts.match" },
  { id: "apart", label: "coverLetter.outline.parts.apart" },
  { id: "value", label: "coverLetter.outline.parts.value" },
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
  const voiceAxes = aboutYou ? Object.values(aboutYou.voice).filter((v) => v !== null) : []

  const text: Record<OutlinePart, string> = {
    voice: answers.voiceSample
      ? `“${answers.voiceSample}”`
      : voiceAxes.length
        ? t("coverLetter.outline.fromAboutYou", {
            voice: voiceAxes.map((v) => t(`coverLetter.outline.voice.${v}`)).join(", "),
          })
        : "",
    opening: join(
      answers.referral && t("coverLetter.outline.referredBy", { name: answers.referral }),
      answers.foundVia && answers.foundVia !== "other" && t(`coverLetter.why.foundVia.${answers.foundVia}`),
      answers.foundStory,
    ),
    match: join(
      ...answers.proof.map((p) => ("bullet" in p ? bulletLabel(p.bullet) : t("coverLetter.proof.notOnResume"))),
      answers.proofStory,
      answers.proofDetail,
    ),
    apart: join(
      ...answers.bring.map((b) => ("kind" in b ? t(`coverLetter.bring.kinds.${b.kind}`) : b.careerChange)),
      answers.bringStory,
    ),
    value: join(
      ...answers.gaps,
      answers.gapsHow,
      answers.onsite && answers.onsite !== "omit" && t(`coverLetter.gaps.onsiteChoices.${answers.onsite}`),
    ),
    closing: join(...answers.roleParts, answers.roleWhy),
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
                    : value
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
                <span className={`line-clamp-3 ${value ? "" : "text-neutral-500"}`}>
                  {value || t("coverLetter.outline.empty")}
                </span>
              </li>
            )
          })}
        </ol>
        <p className="whitespace-pre-line text-neutral-600">{t("coverLetter.outline.signOff", { name })}</p>
      </div>
    </aside>
  )
}
