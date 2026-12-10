import { storyText, type BaseLetter } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"

/** The letter the cards make, with what's about one job left as [blanks]. In English, like the drafts. */
export function BaseLetterPreview({ base, name, contact }: { base: BaseLetter; name: string; contact: string[] }) {
  const t = useT()
  const blank = (label: string) => <span className="text-neutral-500">[{label}]</span>
  const [story, second] = base.stories

  return (
    <aside aria-labelledby="base-preview" className="flex min-w-0 flex-col gap-3 xl:sticky xl:top-0">
      <div>
        <h2 id="base-preview" className="font-semibold">
          {t("coverLetter.base.preview")}
        </h2>
        <p className="text-xs text-muted-foreground">{t("coverLetter.base.previewNote")}</p>
      </div>
      <div
        lang="en"
        className="flex flex-col gap-3 rounded-lg bg-white px-5 py-8 text-[13px] leading-snug break-words text-neutral-900 shadow-sm ring-1 ring-black/10 sm:px-10 sm:py-10"
      >
        <div className="border-b border-neutral-200 pb-3">
          <p className="text-base font-semibold">{name}</p>
          <p className="text-neutral-600">{contact.join(" · ")}</p>
        </div>
        <p>{blank("Date")}</p>
        <p>
          {blank("Hiring manager name, if known")}
          <br />
          {blank("Their title")}
          <br />
          {blank("Company name")}
        </p>
        <p>Dear {blank("Mr./Ms. Last name or Hiring Manager")},</p>
        <p>
          {blank("Hook: what you know about the company")} {blank("The role and why you want it")}
        </p>
        <p>{story ? storyText(story) : blank("Your strongest match for their top requirement")}</p>
        <p>{second ? storyText(second) : blank("More value, or a gap you address")}</p>
        <p>{blank("Closing: enthusiasm, next step and thanks")}</p>
        <p>
          Sincerely,
          <br />
          {name}
        </p>
      </div>
    </aside>
  )
}
