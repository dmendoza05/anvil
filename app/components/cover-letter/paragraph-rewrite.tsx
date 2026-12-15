import { useId, useState } from "react"
import { IconLoader2, IconSparkles } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { COVER_LETTER_LIMITS } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"

/**
 * Asking the agent to rewrite one paragraph, without a checklist note: what
 * should change, in the user's words (or nothing, for a better-written version
 * of the same paragraph). Sits under the paragraph on the page, so it uses the
 * page's colors in both themes.
 */
export function ParagraphRewrite({
  n,
  agentName,
  disabled,
  busy,
  error,
  onRun,
  question,
  hint,
  required = false,
}: {
  /** The paragraph's number, from 1. */
  n: number
  agentName: string
  /** Another rewrite or a save is running. */
  disabled: boolean
  /** This paragraph's rewrite is running. */
  busy: boolean
  error: string | null
  onRun: (request: string) => void
  /** In place of the tab's "What should change?" and its hint. */
  question?: string
  hint?: string
  /** The agent has nothing to go on but the request: it can't be left blank. */
  required?: boolean
}) {
  const t = useT()
  const requestId = useId()
  const [open, setOpen] = useState(false)
  const [request, setRequest] = useState("")

  if (busy) {
    return (
      <p role="status" className="flex items-center gap-2 px-1 pt-1 text-xs text-neutral-600">
        <IconLoader2 className="size-3.5 animate-spin" aria-hidden />
        {t("coverLetter.editor.rewriting", { agent: agentName })}
      </p>
    )
  }

  return (
    <div className="px-1 text-xs">
      {!open ? (
        // Shows while the paragraph is hovered or focused (and when this link has focus), to keep the page clean.
        <button
          type="button"
          disabled={disabled}
          aria-label={t("coverLetter.editor.rewriteParagraph", { n })}
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 text-emerald-700 underline-offset-4 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:underline focus-visible:opacity-100 disabled:pointer-events-none disabled:opacity-0"
        >
          <IconSparkles className="size-3.5" aria-hidden />
          {t("coverLetter.editor.rewrite")}
        </button>
      ) : (
        <div className="mt-1 flex flex-col gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <label htmlFor={requestId} className="font-medium text-neutral-900">
            {question ?? t("coverLetter.editor.rewriteQuestion")}
          </label>
          <textarea
            id={requestId}
            rows={2}
            autoFocus
            maxLength={COVER_LETTER_LIMITS.answer}
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            className="rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-sm text-neutral-900 outline-none focus-visible:border-emerald-600 focus-visible:ring-2 focus-visible:ring-emerald-600/30"
          />
          <p className="text-neutral-600">{hint ?? t("coverLetter.editor.rewriteHint")}</p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="xs"
              disabled={disabled || (required && !request.trim())}
              onClick={() => {
                onRun(request.trim())
                setOpen(false)
                setRequest("")
              }}
            >
              <IconSparkles />
              {t("coverLetter.editor.rewriteWith", { agent: agentName })}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              className="text-neutral-700 hover:bg-neutral-200 hover:text-neutral-900"
              onClick={() => setOpen(false)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="pt-1 text-red-700">
          {t("coverLetter.editor.rewriteFailed", { error })}
        </p>
      )}
    </div>
  )
}
