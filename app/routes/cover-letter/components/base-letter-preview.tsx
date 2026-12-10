import { AskClaudeButton, useCanRunAgent } from "~/components/claude-run"
import { ExportButtons } from "~/components/cover-letter-export/export-buttons"
import { DRAFT_GREETING, DRAFT_NO_SECOND, letterFromDraft, storyLabel, storyText, type BaseLetter } from "~/lib/cover-letter"
import type { BaseDraftView } from "~/lib/db/cover-letters.server"
import { useT } from "~/lib/i18n"
import type { LetterExport } from "~/lib/letter-export"
import { DraftPiece, WithBlanks } from "~/routes/cover-letter/components/draft-piece"

/**
 * The letter the cards make, with what's about one job left as [blanks]. In English, like the drafts.
 * Once there's an AI draft it shows a sample letter put together from it: the opening, the first
 * two achievements' paragraphs and the closing, each editable here (each job's letter picks its own
 * two). Exports take the same letter, blanks and all.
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
  draft: BaseDraftView | null
  /** A draft run already going (another tab, or before a reload). */
  draftJobId: string | null
}) {
  const t = useT()
  const canRun = useCanRunAgent()
  const blank = (label: string) => <span className="text-neutral-500">[{label}]</span>
  const [story, second] = base.stories
  const sampleIds = [story, second].filter(Boolean).map((s) => s.id)
  /** The letter's header blanks, shared by the page and the exports. */
  const recipient = ["Hiring manager name, if known", "Their title", "Company name"]
  const paragraphs = draft ? letterFromDraft(draft, sampleIds, name) : []
  const exported = (): LetterExport => ({
    sender: { name },
    contacts: contact,
    date: "[Date]",
    recipient: recipient.map((r) => `[${r}]`),
    paragraphs,
  })
  /** Something to (re)write: a piece out of date, or an achievement with no paragraph yet. */
  const behind =
    draft &&
    (draft.missing.length > 0 ||
      [draft.opening, draft.closing, ...Object.values(draft.paragraphs)].some((p) => !p || p.stale) ||
      Boolean(draft.extra?.stale && !draft.extra.edited))
  const paragraphFor = (s: (typeof base.stories)[number] | undefined, fallback: string) => {
    const view = s && draft?.paragraphs[s.id]
    if (view)
      return (
        <DraftPiece
          piece={s.id}
          view={view}
          onPaper
          name={t("coverLetter.base.draft.pieceParagraph", { title: storyLabel(s) })}
        />
      )
    return <p>{s ? storyText(s) : blank(fallback)}</p>
  }

  return (
    <aside aria-labelledby="base-preview" className="flex min-w-0 flex-col gap-3 xl:sticky xl:top-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="base-preview" className="font-semibold">
            {t("coverLetter.base.preview")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("coverLetter.base.previewNote")}
            {draft && base.stories.length > 2 && <> {t("coverLetter.base.draft.sample")}</>}
          </p>
        </div>
        {draft && (
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons build={exported} text={paragraphs.join("\n\n")} name={name} company="Base" />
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
          <>
            <p>
              <WithBlanks text={DRAFT_GREETING} />
            </p>
            {draft.opening ? (
              <DraftPiece piece="opening" view={draft.opening} onPaper name={t("coverLetter.base.draft.pieceOpening")} />
            ) : (
              <p>{blank("Hook: what you know about the company")}</p>
            )}
            {paragraphFor(story, "Your strongest match for their top requirement")}
            {second ? (
              paragraphFor(second, "More value, or a gap you address")
            ) : (
              // One achievement: body 2 is the user's to write, or to draft from what they ask.
              <DraftPiece
                piece="extra"
                view={draft.extra}
                placeholder={DRAFT_NO_SECOND}
                needsRequest
                onPaper
                name={t("coverLetter.base.draft.pieceExtra")}
              />
            )}
            {draft.closing ? (
              <DraftPiece piece="closing" view={draft.closing} onPaper name={t("coverLetter.base.draft.pieceClosing")} />
            ) : (
              <p>{blank("Closing: enthusiasm, next step and thanks")}</p>
            )}
          </>
        ) : (
          <>
            <p>Dear {blank("Mr./Ms. Last name or Hiring Manager")},</p>
            <p>
              {blank("Hook: what you know about the company")} {blank("The role and why you want it")}
            </p>
            <p>{story ? storyText(story) : blank("Your strongest match for their top requirement")}</p>
            <p>{second ? storyText(second) : blank("More value, or a gap you address")}</p>
            <p>{blank("Closing: enthusiasm, next step and thanks")}</p>
          </>
        )}
        <p>
          Sincerely,
          <br />
          {name}
        </p>
      </div>
      {canRun && (
        <div className="flex flex-col gap-2">
          {behind && <p className="text-sm text-muted-foreground">{t("coverLetter.base.draft.stale")}</p>}
          {draft && !behind && <p className="text-sm text-muted-foreground">{t("coverLetter.base.draft.keepsEdits")}</p>}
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
