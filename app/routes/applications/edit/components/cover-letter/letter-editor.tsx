import { useEffect, useMemo, useState } from "react"
import { useFetcher } from "react-router"
import {
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconCopy,
  IconDownload,
  IconFileText,
  IconLoader2,
  IconPencil,
} from "@tabler/icons-react"

import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Textarea } from "~/components/ui/textarea"
import { checkCoverLetter, splitLetter, type LetterContext } from "~/lib/cover-letter-check"
import {
  COMPANY_STAGES,
  COVER_LETTER_LIMITS,
  INDUSTRIES,
  OPENINGS,
  recipientParts,
  SCENARIOS,
  type CoverLetter,
} from "~/lib/cover-letter"
import { formatDate } from "~/lib/format-date"
import { letterAsText, letterExport, letterFileName, saveBlob, type Sender } from "./letter-export"

type SaveResult = { intent: string; error: string | null }

/**
 * The last step: the letter, editable, with the skill's checklist updating as
 * you type, the alternative openings to swap in, the interview talking points,
 * and export (PDF, .txt, copy). Edits are yours until you save them.
 */
export function LetterEditor({
  saved,
  company,
  checkContext,
  sender,
  applicationPath,
  onChangeAnswers,
}: {
  saved: CoverLetter & { letter: string }
  company: string
  /** What the check compares the letter with: the posting, the resume, the voice. */
  checkContext: LetterContext
  sender: Sender
  applicationPath: string
  onChangeAnswers: () => void
}) {
  const [text, setText] = useState(saved.letter)
  const dirty = text !== saved.letter
  const save = useFetcher<SaveResult>()
  const clear = useFetcher<SaveResult>()
  const saving = save.state !== "idle"
  const saveError = save.data?.intent === "cover-letter-text" ? save.data.error : null

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const check = useMemo(() => checkCoverLetter(text, checkContext), [text, checkContext])
  const opening = useMemo(() => splitLetter(text).paragraphs[0] ?? "", [text])
  const exported = () =>
    letterExport({
      sender,
      company,
      recipientName: recipientParts(saved.answers.recipient).name,
      recipientTitle: recipientParts(saved.answers.recipient).title,
      letter: text,
    })

  const swapOpening = (next: string) => setText((t) => replaceOpening(t, next))

  const leave = (then: () => void) => {
    if (!dirty || confirm("Leave without saving your edits to the letter?")) then()
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="letter-heading" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="letter-heading" className="text-lg font-semibold">
              Your cover letter
            </h2>
            <p className="text-sm text-muted-foreground">
              {saved.editedAt
                ? `Edited ${formatDate(saved.editedAt)}`
                : saved.generatedAt
                  ? `Written ${formatDate(saved.generatedAt)}`
                  : "Saved"}
              {saved.approach &&
                ` · ${[
                  INDUSTRIES[saved.approach.industry],
                  saved.approach.stage && COMPANY_STAGES[saved.approach.stage],
                  SCENARIOS[saved.approach.scenario],
                  `${OPENINGS[saved.approach.opening].toLowerCase()} opening`,
                ]
                  .filter(Boolean)
                  .join(" · ")}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => leave(onChangeAnswers)}>
              <IconPencil />
              Change answers or rewrite
            </Button>
          </div>
        </div>

        <Textarea
          aria-label="Cover letter"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={COVER_LETTER_LIMITS.letter}
          className="field-sizing-content min-h-[32rem] p-5 text-[15px] leading-relaxed"
          onKeyDown={(e) => {
            // Cmd/Ctrl+S saves, as in any editor.
            if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              document.getElementById("save-letter")?.click()
            }
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <save.Form method="post" action={applicationPath}>
            <input type="hidden" name="intent" value="cover-letter-text" />
            <input type="hidden" name="letter" value={text} />
            <Button id="save-letter" type="submit" disabled={!dirty || saving || !text.trim()}>
              {saving ? <IconLoader2 className="animate-spin" /> : <IconCheck />}
              {saving ? "Saving…" : dirty ? "Save letter" : "Saved"}
            </Button>
          </save.Form>
          {dirty && (
            <Button variant="ghost" onClick={() => setText(saved.letter)}>
              Discard edits
            </Button>
          )}
          <span className="mx-1 hidden h-6 border-s sm:block" aria-hidden />
          <ExportButtons build={exported} text={text} name={sender.name} company={company} />
          {saveError && (
            <p role="alert" className="w-full text-sm text-destructive">
              Couldn't save: {saveError}
            </p>
          )}
        </div>

        <clear.Form
          method="post"
          action={applicationPath}
          onSubmit={(e) => {
            if (!confirm("Delete this cover letter and your answers for this job, and start over?")) e.preventDefault()
          }}
        >
          <input type="hidden" name="intent" value="cover-letter-clear" />
          <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
            Start over
          </Button>
        </clear.Form>
      </section>

      <aside className="flex flex-col gap-6 xl:sticky xl:top-0">
        <Checklist wordCount={check.wordCount} findings={check.findings} />

        {saved.alternatives.length > 0 && (
          <section className="flex flex-col gap-3 text-sm">
            <h3 className="font-medium">Other openings</h3>
            {saved.alternatives.map((alt) => {
              const inUse = opening.trim() === alt.text.trim()
              return (
                <div key={alt.text} className="flex flex-col gap-2 rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">{OPENINGS[alt.opening]}</p>
                  <p>{alt.text}</p>
                  <Button
                    variant="outline"
                    size="xs"
                    className="self-start"
                    disabled={inUse}
                    onClick={() => swapOpening(alt.text)}
                  >
                    {inUse ? "In use" : "Use this opening"}
                  </Button>
                </div>
              )
            })}
            <p className="text-xs text-muted-foreground">
              Swapping replaces the letter's first paragraph. Save to keep it; Discard edits brings the old one back.
            </p>
          </section>
        )}

        {saved.talkingPoints.length > 0 && (
          <section className="flex flex-col gap-2 text-sm">
            <h3 className="font-medium">For the interview</h3>
            <p className="text-xs text-muted-foreground">Be ready to say more about what the letter claims.</p>
            <ul className="list-disc space-y-1 pl-5">
              {saved.talkingPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  )
}

/** Replaces the letter's first paragraph (after the greeting) with another opening. */
export function replaceOpening(letter: string, opening: string): string {
  const { greeting, paragraphs, signOff } = splitLetter(letter)
  const body = paragraphs.length ? [opening.trim(), ...paragraphs.slice(1)] : [opening.trim()]
  return [greeting, ...body, signOff].filter(Boolean).join("\n\n")
}

function Checklist({ wordCount, findings }: { wordCount: number; findings: ReturnType<typeof checkCoverLetter>["findings"] }) {
  const { minWords, maxWords } = COVER_LETTER_LIMITS
  const inRange = wordCount >= minWords && wordCount <= maxWords
  const fixes = findings.filter((f) => f.severity === "fix" && f.rule !== "length")
  const suggestions = findings.filter((f) => f.severity === "suggestion")

  return (
    <section aria-live="polite" className="flex flex-col gap-3 rounded-xl border p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">Checklist</h3>
        <Badge variant={inRange ? "secondary" : "outline"} className="tabular-nums">
          {wordCount} / {minWords}–{maxWords} words
        </Badge>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={`h-full rounded-full ${inRange ? "bg-primary" : "bg-amber-500"}`}
          style={{ width: `${Math.min(100, (wordCount / maxWords) * 100)}%` }}
        />
      </div>
      {!inRange && (
        <p className="text-xs text-muted-foreground">
          {wordCount < minWords ? "A little short: add a specific result or what draws you to them." : "Too long: cut what your resume already says."}
        </p>
      )}
      {fixes.length === 0 && suggestions.length === 0 ? (
        <p className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
          <IconCircleCheck className="size-4" aria-hidden />
          {inRange ? "Nothing to fix." : "Nothing else to fix."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...fixes, ...suggestions].map((f, i) => (
            <li key={`${f.rule}-${i}`} className="flex gap-2">
              <IconAlertTriangle
                className={`mt-0.5 size-4 shrink-0 ${f.severity === "fix" ? "text-destructive" : "text-amber-600 dark:text-amber-400"}`}
                aria-label={f.severity === "fix" ? "Fix" : "Suggestion"}
              />
              <span>
                <span className="text-muted-foreground">{f.where}: </span>
                {f.message}
                {f.excerpt && <span className="block truncate text-xs text-muted-foreground">“{f.excerpt}”</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        It checks what a program can. Read it once more as the hiring manager: would you want to meet this person?
      </p>
    </section>
  )
}

function ExportButtons({
  build,
  text,
  name,
  company,
}: {
  build: () => ReturnType<typeof letterExport>
  text: string
  name: string
  company: string
}) {
  const [pdfState, setPdfState] = useState<"idle" | "busy" | "failed">("idle")
  const [copied, setCopied] = useState(false)

  return (
    <>
      <Button
        variant="outline"
        disabled={pdfState === "busy"}
        onClick={async () => {
          setPdfState("busy")
          try {
            const { letterPdfBlob } = await import("./letter-pdf")
            saveBlob(await letterPdfBlob(build()), letterFileName(name, company, "pdf"))
            setPdfState("idle")
          } catch (error) {
            console.error(error)
            setPdfState("failed")
          }
        }}
      >
        {pdfState === "busy" ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
        {pdfState === "failed" ? "Couldn't make the PDF, try again" : "PDF"}
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          saveBlob(new Blob([letterAsText(build())], { type: "text/plain;charset=utf-8" }), letterFileName(name, company, "txt"))
        }
      >
        <IconFileText />
        .txt
      </Button>
      <Button
        variant="outline"
        aria-label={copied ? "Copied" : "Copy the letter"}
        onClick={async () => {
          await navigator.clipboard.writeText(text.trim())
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        {copied ? <IconCheck /> : <IconCopy />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </>
  )
}
