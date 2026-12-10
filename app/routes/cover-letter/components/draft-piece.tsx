import { useEffect, useRef, useState, type ReactNode } from "react"
import { useFetcher } from "react-router"

import { PAGE_FIELD, ParagraphGuide } from "~/components/cover-letter/paragraph-guide"
import { ParagraphRewrite } from "~/components/cover-letter/paragraph-rewrite"
import { Textarea } from "~/components/ui/textarea"
import { useAgentRun } from "~/components/use-agent-run"
import { COVER_LETTER_LIMITS } from "~/lib/cover-letter"
import type { DraftPieceView } from "~/lib/db/cover-letters.server"
import { useT } from "~/lib/i18n"

/** Text with each [blank] greyed, like the outline's. */
export function WithBlanks({ text }: { text: string }) {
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
 * One piece of the base letter's draft (the opening, the closing, an achievement's paragraph, or
 * the extra body 2 for a letter with one achievement), edited in place like the Cover letter tab's
 * letter: type into it (saved once typing stops, and kept when the letter is drafted again), the
 * template's guide for the part while it's focused, and Rewrite to have AI write just this piece
 * again with what should change. `piece` is "opening", "closing", "extra" or the achievement's id.
 */
export function DraftPiece({
  piece,
  view,
  index,
  label,
  placeholder,
  note,
  needsRequest = false,
}: {
  piece: string
  view: DraftPieceView | null
  /** Its place in the letter's 4 paragraphs, from 0: which part of the template it is. */
  index: number
  /** The field's name for screen readers. */
  label: string
  /** Shown while it's empty. */
  placeholder?: string
  /** Screen-only notes under it, such as the achievement it tells. */
  note?: ReactNode
  /** AI has nothing to write it from but what the user asks (the extra paragraph). */
  needsRequest?: boolean
}) {
  const t = useT()
  const fetcher = useFetcher<{ error: string | null }>()
  const run = useAgentRun()
  const saved = view?.text ?? ""
  const [text, setText] = useState(saved)
  const [focused, setFocused] = useState(false)
  /** The text last sent, so a refused save isn't sent again until it changes. */
  const sent = useRef<string | null>(null)
  /** The saved text this field last matched: a redraft replaces the text only if it wasn't edited since. */
  const synced = useRef(saved)

  // A redraft (or another tab) saved new text: show it, unless there are edits here.
  useEffect(() => {
    setText((current) => (current === synced.current ? saved : current))
    synced.current = saved
  }, [saved])

  const dirty = text !== saved
  const saving = fetcher.state !== "idle"
  const redrafting = run.busy || run.syncing
  const error = fetcher.data?.error && sent.current === text ? fetcher.data.error : null
  const save = () => {
    if (!dirty || saving || redrafting || !text.trim() || sent.current === text) return
    sent.current = text
    fetcher.submit({ intent: "base-draft-edit", piece, text }, { method: "post" })
  }

  // Saves on its own once typing stops, as the tab's letter does.
  useEffect(() => {
    if (!dirty || !text.trim()) return
    const timer = setTimeout(save, 1200)
    return () => clearTimeout(timer)
  })

  const guideId = `guide-${piece}`
  return (
    <div
      className="group"
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false)
      }}
    >
      <Textarea
        aria-label={label}
        aria-describedby={focused ? guideId : undefined}
        aria-invalid={Boolean(error)}
        value={text}
        placeholder={placeholder}
        readOnly={redrafting}
        maxLength={COVER_LETTER_LIMITS.happened}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          // Cmd/Ctrl+S saves now, as in any editor.
          if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            save()
          }
        }}
        className={`${PAGE_FIELD} placeholder:text-neutral-500 ${redrafting ? "animate-pulse opacity-60" : ""}`}
      />
      {(note || view?.edited || view?.stale || error) && (
        <p className="flex flex-wrap gap-x-3 px-1 pt-0.5 text-xs text-neutral-500">
          {note}
          {view?.edited && <span>{t("coverLetter.base.draft.edited")}</span>}
          {view?.stale && <span>{t("coverLetter.base.draft.pieceStale")}</span>}
          {error && (
            <span role="alert" className="text-red-700">
              {error}
            </span>
          )}
        </p>
      )}
      {run.usable && (text.trim() || needsRequest) && (
        <ParagraphRewrite
          n={index + 1}
          agentName={run.agentName}
          disabled={dirty || saving}
          busy={redrafting}
          error={run.status === "failed" ? (run.job?.result ?? "") : null}
          onRun={(request) => run.start({ task: "cover-letter-base", piece, ...(request && { request }) })}
          {...(needsRequest && {
            question: t("coverLetter.base.draft.extraQuestion"),
            hint: t("coverLetter.base.draft.extraHint"),
            required: true,
          })}
        />
      )}
      {/* Below the paragraph, so the text just clicked doesn't move. */}
      {focused && <ParagraphGuide id={guideId} index={index} count={4} paragraph={text} />}
    </div>
  )
}
