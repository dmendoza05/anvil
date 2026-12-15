import { useId, useState } from "react"
import { IconLoader2, IconSparkles } from "@tabler/icons-react"
import type React from "react"

import { Button } from "~/components/ui/button"
import { Textarea } from "~/components/ui/textarea"
import type { CoverLetterFinding } from "~/lib/cover-letter-check"
import { COVER_LETTER_LIMITS } from "~/lib/cover-letter"
import { useT, type MessageKey } from "~/lib/i18n"

/** A one-click change to the letter. */
export type QuickFix = { label: string; apply: () => void }

/**
 * Asking the user about a passage, and having the agent rewrite its paragraph
 * with the answer. Absent when no agent can run.
 */
export type AskFix = {
  question: string
  agentName: string
  /** Another rewrite is running (one at a time). */
  disabled: boolean
  /** This note's rewrite is running. */
  busy: boolean
  error: string | null
  run: (answer: string) => void
}

/** A finding's message in the interface language. */
export function useNoteMessage() {
  const t = useT()
  return (finding: CoverLetterFinding) => t(`coverLetter.notes.${finding.note.id}` as MessageKey, finding.note.vars)
}

/**
 * One margin note: what the check found, the phrase, and what you can do about
 * it: a quick fix, a question whose answer the agent works in, show the phrase
 * in the letter, or dismiss it.
 */
export function NoteCard({
  finding,
  fixes,
  ask,
  onShow,
  onDismiss,
}: {
  finding: CoverLetterFinding
  fixes: QuickFix[]
  ask: AskFix | null
  onShow: (() => void) | null
  onDismiss: () => void
}) {
  const t = useT()
  const message = useNoteMessage()
  const answerId = useId()
  const [asking, setAsking] = useState(false)
  const [answer, setAnswer] = useState("")
  const fix = finding.severity === "fix"

  return (
    <article
      className={`flex flex-col gap-2 rounded-xl border bg-background px-3.5 py-3 text-[13px] leading-[1.45] ${
        fix ? "border-red-300 dark:border-red-900" : "border-amber-300 dark:border-amber-800"
      }`}
    >
      <p
        className={`text-[11px] font-semibold uppercase ${fix ? "text-red-700 dark:text-red-400" : "text-amber-800 dark:text-amber-400"}`}
      >
        {t(fix ? "coverLetter.editor.fix" : "coverLetter.editor.suggestion")}
      </p>
      <p>{message(finding)}</p>
      {finding.excerpt && <p className="line-clamp-2 text-xs text-muted-foreground">“{finding.excerpt}”</p>}

      {ask?.busy ? (
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
          <IconLoader2 className="size-3.5 animate-spin" aria-hidden />
          {t("coverLetter.editor.rewriting", { agent: ask.agentName })}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {fixes.map((f) => (
            <NoteAction key={f.label} strong onClick={f.apply}>
              {f.label}
            </NoteAction>
          ))}
          {ask && !asking && (
            <NoteAction strong disabled={ask.disabled} onClick={() => setAsking(true)}>
              {t("coverLetter.editor.ask")}
            </NoteAction>
          )}
          {onShow && <NoteAction onClick={onShow}>{t("coverLetter.editor.show")}</NoteAction>}
          <NoteAction onClick={onDismiss}>{t("coverLetter.editor.dismiss")}</NoteAction>
        </div>
      )}

      {ask && asking && !ask.busy && (
        <div className="flex flex-col gap-2 border-t pt-2">
          <label htmlFor={answerId} className="text-xs font-medium">
            {ask.question}
          </label>
          <Textarea
            id={answerId}
            rows={2}
            autoFocus
            maxLength={COVER_LETTER_LIMITS.answer}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            className="text-sm"
          />
          <p className="text-xs text-muted-foreground">{t("coverLetter.editor.askHint")}</p>
          <div className="flex flex-wrap gap-1.5">
            <Button size="xs" disabled={ask.disabled} onClick={() => ask.run(answer)}>
              <IconSparkles />
              {t("coverLetter.editor.rewriteWith", { agent: ask.agentName })}
            </Button>
            <Button variant="ghost" size="xs" onClick={() => setAsking(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
      {ask?.error && (
        <p role="alert" className="text-xs text-destructive">
          {t("coverLetter.editor.rewriteFailed", { error: ask.error })}
        </p>
      )}
    </article>
  )
}

/** A note's action, as a text link: green for what changes the letter, gray for the rest. */
function NoteAction({
  strong,
  disabled,
  onClick,
  children,
}: {
  strong?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`text-start underline-offset-4 hover:underline disabled:pointer-events-none disabled:opacity-50 ${
        strong ? "font-medium text-primary dark:text-emerald-400" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}
