import { AskClaudeButton, useCanRunAgent } from "~/components/claude-run"
import { ExportButtons } from "~/components/cover-letter-export/export-buttons"
import { storyText, type BaseLetter } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"
import type { LetterExport } from "~/lib/letter-export"

/** The AI draft as the page shows it: `stale` when the achievements or About you changed since. */
export type DraftView = { text: string; stale: boolean }

/** Text with each [blank] greyed, like the outline's. */
function WithBlanks({ text }: { text: string }) {
  return text.split(/(\[[^\]\n]{1,80}\])/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="text-neutral-500">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/**
 * The letter the cards make, with what's about one job left as [blanks]. In English, like the drafts.
 * Once there's an AI draft it shows the draft (read-only: change the cards and redraft), with the
 * same exports as an application's letter, blanks and all.
 */
export function BaseLetterPreview({
  base,
  name,
  contact,
  draft,
  draftJobId,
}: {
  base: BaseLetter
  name: string
  contact: string[]
  draft: DraftView | null
  /** A draft run already going (another tab, or before a reload). */
  draftJobId: string | null
}) {
  const t = useT()
  const canRun = useCanRunAgent()
  const blank = (label: string) => <span className="text-neutral-500">[{label}]</span>
  const [story, second] = base.stories
  /** The letter's header blanks, shared by the page and the exports. */
  const recipient = ["Hiring manager name, if known", "Their title", "Company name"]
  const exported = (): LetterExport => ({
    sender: { name },
    contacts: contact,
    date: "[Date]",
    recipient: recipient.map((r) => `[${r}]`),
    paragraphs: (draft?.text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
  })

  return (
    <aside aria-labelledby="base-preview" className="flex min-w-0 flex-col gap-3 xl:sticky xl:top-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="base-preview" className="font-semibold">
            {t("coverLetter.base.preview")}
          </h2>
          <p className="text-xs text-muted-foreground">{t("coverLetter.base.previewNote")}</p>
        </div>
        {draft && (
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons build={exported} text={draft.text} name={name} company="Base" />
          </div>
        )}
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
          {recipient.map((r, i) => (
            <span key={r}>
              {i > 0 && <br />}
              {blank(r)}
            </span>
          ))}
        </p>
        {draft ? (
          // From the greeting to the signed name; one paragraph per blank-line block, line breaks kept.
          draft.text.split(/\n\s*\n/).map((paragraph, i) => (
            <p key={i} className="whitespace-pre-line">
              <WithBlanks text={paragraph.trim()} />
            </p>
          ))
        ) : (
          <>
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
          </>
        )}
      </div>
      {canRun && (
        <div className="flex flex-col gap-2">
          {draft?.stale && <p className="text-sm text-muted-foreground">{t("coverLetter.base.draft.stale")}</p>}
          {base.stories.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("coverLetter.base.draft.needsStory")}</p>
          )}
          <AskClaudeButton
            task="cover-letter-base"
            activeJobId={draftJobId}
            disabled={base.stories.length === 0}
            label={(agent) => t(draft ? "coverLetter.base.draft.again" : "coverLetter.base.draft.with", { name: agent })}
          />
        </div>
      )}
    </aside>
  )
}
