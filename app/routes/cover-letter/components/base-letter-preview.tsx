import { useState } from "react"
import { Link } from "react-router"

import { AskClaudeButton, useCanRunAgent } from "~/components/claude-run"
import { ExportButtons } from "~/components/cover-letter-export/export-buttons"
import { baseDraftState, DRAFT_GREETING, DRAFT_NO_SECOND, letterFromDraft, storyLabel, storyText, type BaseLetter, type Story } from "~/lib/cover-letter"
import type { BaseDraftView } from "~/lib/db/cover-letters.server"
import { useT } from "~/lib/i18n"
import type { LetterExport } from "~/lib/letter-export"
import { WithBlanks } from "~/components/cover-letter/with-blanks"
import { DraftPiece } from "~/routes/cover-letter/components/draft-piece"

/**
 * The letter the cards make, with what's about one job left as [blanks]. In English, like the drafts.
 * Once there's an AI draft it shows a sample letter put together from it: the opening, two
 * achievements' paragraphs (the first two, or picked under each) and the closing, each typed into
 * in place like the Cover letter tab's letter (each job's letter picks its own two). Exports take
 * the same letter, blanks and all.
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
  /** The achievements shown in body 1 and 2: picked under each, else the first two. */
  const [shown, setShown] = useState<[string | null, string | null]>([null, null])
  const story = base.stories.find((s) => s.id === shown[0]) ?? base.stories[0]
  const second = base.stories.find((s) => s.id === shown[1] && s !== story) ?? base.stories.find((s) => s !== story)
  const sampleIds = [story, second].filter((s): s is Story => Boolean(s)).map((s) => s.id)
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
  const behind = baseDraftState(draft) === "behind"

  /** Under a body paragraph: the achievement it tells, and with 3 or more, a pick of which to show. */
  const storyNote = (slot: 0 | 1, current: Story) => {
    const other = slot === 0 ? second : story
    const choices = base.stories.filter((s) => s !== other)
    if (choices.length < 2) return <span>{t("coverLetter.base.draft.from", { title: storyLabel(current) })}</span>
    return (
      <label className="flex items-center gap-1.5">
        {t("coverLetter.base.draft.fromPick")}
        <select
          value={current.id}
          onChange={(e) => setShown((prev) => (slot === 0 ? [e.target.value, prev[1]] : [prev[0], e.target.value]))}
          className="max-w-56 truncate rounded border border-neutral-300 bg-white px-1 py-0.5 text-xs text-neutral-900"
        >
          {choices.map((s) => (
            <option key={s.id} value={s.id}>
              {storyLabel(s)}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const paragraphFor = (slot: 0 | 1, s: Story) => (
    <DraftPiece
      key={s.id}
      piece={s.id}
      view={draft?.paragraphs[s.id] ?? null}
      index={slot + 1}
      label={t("coverLetter.base.draft.pieceParagraph", { title: storyLabel(s) })}
      placeholder={storyText(s)}
      note={storyNote(slot, s)}
    />
  )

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
            <DraftPiece
              piece="opening"
              view={draft.opening}
              index={0}
              label={t("coverLetter.base.draft.pieceOpening")}
              placeholder="[Hook: what you know about the company] [The role and why you want it]"
            />
            {story ? paragraphFor(0, story) : <p>{blank("Your strongest match for their top requirement")}</p>}
            {second ? (
              paragraphFor(1, second)
            ) : (
              // One achievement: body 2 is the user's to write, or to draft from what they ask.
              <DraftPiece
                piece="extra"
                view={draft.extra}
                index={2}
                label={t("coverLetter.base.draft.pieceExtra")}
                placeholder={DRAFT_NO_SECOND}
                needsRequest
              />
            )}
            <DraftPiece
              piece="closing"
              view={draft.closing}
              index={3}
              label={t("coverLetter.base.draft.pieceClosing")}
              placeholder="[Closing: enthusiasm, next step and thanks]"
            />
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
      {!canRun && base.stories.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("coverLetter.base.draft.noAgent")}{" "}
          <Link to="/settings" className="font-medium text-foreground underline underline-offset-4">
            {t("coverLetter.base.draft.openSettings")}
          </Link>
        </p>
      )}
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
