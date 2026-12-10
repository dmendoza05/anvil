import { useEffect, useId, useState } from "react"
import { useFetcher } from "react-router"
import { IconLoader2, IconPencil, IconSparkles } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { Textarea } from "~/components/ui/textarea"
import { useAgentRun } from "~/components/use-agent-run"
import { COVER_LETTER_LIMITS } from "~/lib/cover-letter"
import type { DraftPieceView } from "~/lib/db/cover-letters.server"
import { useT } from "~/lib/i18n"
import { cn } from "~/lib/utils"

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
 * the extra body 2 for a letter with one achievement): its text, Edit to change it by hand (kept
 * when the letter is drafted again), and Redraft to have AI write just this piece again, with what
 * the user wants changed. `piece` is "opening", "closing", "extra" or the achievement's id. With
 * no `view` yet, it shows `placeholder` and offers to write or draft it.
 */
export function DraftPiece({
  piece,
  view,
  placeholder,
  name,
  needsRequest = false,
  onPaper = false,
  className,
}: {
  piece: string
  view: DraftPieceView | null
  /** Shown while there's no piece yet. */
  placeholder?: string
  /** What the piece is, for the buttons' labels: "the opening", "the paragraph for …". */
  name: string
  /** AI has nothing to write it from but what the user asks (the extra paragraph). */
  needsRequest?: boolean
  /** In the preview's white page: colors that read on it in dark mode too. */
  onPaper?: boolean
  className?: string
}) {
  const t = useT()
  const requestId = useId()
  const fetcher = useFetcher<{ error: string | null }>()
  const run = useAgentRun()
  /** The text being edited; null when not editing. */
  const [text, setText] = useState<string | null>(null)
  /** What to change, while asking for a redraft; null when not asking. */
  const [request, setRequest] = useState<string | null>(null)
  const saving = fetcher.state !== "idle"
  const error = fetcher.data?.error ?? null

  // Saved: close the editor.
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data && !fetcher.data.error) setText(null)
  }, [fetcher.state, fetcher.data])

  const redrafting = run.busy || run.syncing
  const redraft = (ask: string) => {
    if (view?.edited && !confirm(t("coverLetter.base.draft.replaceEdits"))) return
    run.start({ task: "cover-letter-base", piece, ...(ask && { request: ask }) })
    setRequest(null)
  }
  const muted = onPaper ? "text-neutral-500" : "text-muted-foreground"
  const buttonColors = onPaper ? "hover:bg-neutral-100 hover:text-neutral-900" : undefined

  if (text !== null)
    return (
      <form
        className={cn("flex flex-col gap-2", className)}
        onSubmit={(e) => {
          e.preventDefault()
          fetcher.submit({ intent: "base-draft-edit", piece, text }, { method: "post" })
        }}
      >
        <Textarea
          aria-label={t("coverLetter.base.draft.editPiece", { piece: name })}
          value={text}
          maxLength={COVER_LETTER_LIMITS.happened}
          rows={5}
          autoFocus
          aria-invalid={Boolean(error)}
          onChange={(e) => setText(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={saving || !text.trim()}>
            {t("common.save")}
          </Button>
          <Button type="button" size="sm" variant="ghost" className={buttonColors} onClick={() => setText(null)}>
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    )

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className="whitespace-pre-line">
        <WithBlanks text={view?.text ?? placeholder ?? ""} />
      </p>
      {redrafting ? (
        <p role="status" className={cn("flex items-center gap-2 text-xs", muted)}>
          <IconLoader2 className="size-3.5 animate-spin" aria-hidden />
          {t("coverLetter.base.draft.redrafting", { name: run.agentName })}
        </p>
      ) : request !== null ? (
        <form
          className={cn(
            "mt-1 flex flex-col gap-2 rounded-lg border p-3 text-xs",
            onPaper ? "border-neutral-200 bg-neutral-50 text-neutral-900" : "bg-muted/40",
          )}
          onSubmit={(e) => {
            e.preventDefault()
            redraft(request.trim())
          }}
        >
          <label htmlFor={requestId} className="font-medium">
            {needsRequest ? t("coverLetter.base.draft.extraQuestion") : t("coverLetter.editor.rewriteQuestion")}
          </label>
          <Textarea
            id={requestId}
            rows={2}
            autoFocus
            maxLength={COVER_LETTER_LIMITS.answer}
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            className={onPaper ? "border-neutral-300 bg-white text-neutral-900" : undefined}
          />
          <p className={muted}>
            {needsRequest ? t("coverLetter.base.draft.extraHint") : t("coverLetter.editor.rewriteHint")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button type="submit" size="xs" disabled={needsRequest && !request.trim()}>
              <IconSparkles />
              {t(view ? "coverLetter.base.draft.redraftWith" : "coverLetter.base.draft.draftWith", {
                name: run.agentName,
              })}
            </Button>
            <Button type="button" variant="ghost" size="xs" className={buttonColors} onClick={() => setRequest(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", muted)}>
          {view?.edited && <span>{t("coverLetter.base.draft.edited")}</span>}
          {view?.stale && <span>{t("coverLetter.base.draft.pieceStale")}</span>}
          <Button
            variant="ghost"
            size="xs"
            className={buttonColors}
            aria-label={t(view ? "coverLetter.base.draft.editPiece" : "coverLetter.base.draft.writePiece", {
              piece: name,
            })}
            onClick={() => setText(view?.text ?? "")}
          >
            <IconPencil />
            {t(view ? "coverLetter.base.draft.edit" : "coverLetter.base.draft.write")}
          </Button>
          {run.usable && (
            <Button
              variant="ghost"
              size="xs"
              className={buttonColors}
              aria-label={t(view ? "coverLetter.base.draft.redraftPiece" : "coverLetter.base.draft.draftPiece", {
                piece: name,
                name: run.agentName,
              })}
              onClick={() => setRequest("")}
            >
              <IconSparkles />
              {t(view ? "coverLetter.base.draft.redraft" : "coverLetter.base.draft.draftOne")}
            </Button>
          )}
          {run.status === "failed" && <span role="alert">{t("coverLetter.base.draft.redraftFailed")}</span>}
        </div>
      )}
    </div>
  )
}
