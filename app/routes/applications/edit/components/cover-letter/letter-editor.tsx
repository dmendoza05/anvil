import { useEffect, useMemo, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck, IconCopy, IconDownload, IconFileText, IconLoader2, IconPencil } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import { checkCoverLetter, splitLetter, type CoverLetterFinding, type LetterContext } from "~/lib/cover-letter-check"
import { COVER_LETTER_LIMITS, recipientParts, type CoverLetter } from "~/lib/cover-letter"
import { useT, type MessageKey } from "~/lib/i18n"
import {
  dropIfEmpty,
  excerptText,
  fromDoc,
  paragraphIndexes,
  placeOf,
  removeSentence,
  replaceSentence,
  setParagraph,
  toDoc,
  type LetterDoc,
  type NotePlace,
} from "./letter-doc"
import { letterAsText, letterExport, letterFileName, saveBlob, type Sender } from "./letter-export"
import { NoteCard, type AskFix, type QuickFix } from "./letter-notes"
import { ParagraphGuide } from "./paragraph-guide"
import { ParagraphRewrite } from "./paragraph-rewrite"
import type { StepId } from "./steps"
import { useAgentRun } from "./use-agent-run"

type SaveResult = { intent: string; error: string | null }

/** The question a note asks, for the passages only the user can make personal. */
const QUESTIONS: Record<string, MessageKey> = {
  repeated: "coverLetter.editor.questions.repeated",
  resumeEcho: "coverLetter.editor.questions.whatHappened",
  postingEcho: "coverLetter.editor.questions.yourWords",
  writingToApply: "coverLetter.editor.questions.opening",
  perfectCandidate: "coverLetter.editor.questions.opening",
  sawPosting: "coverLetter.editor.questions.opening",
  startsWithI: "coverLetter.editor.questions.opening",
  callToAction: "coverLetter.editor.questions.nextStep",
  lookForward: "coverLetter.editor.questions.nextStep",
  resumeAttached: "coverLetter.editor.questions.nextStep",
  atYourConvenience: "coverLetter.editor.questions.nextStep",
  placeholder: "coverLetter.editor.questions.placeholder",
}

/** What a rewrite the user asked for tells the agent (in English, like the check's messages). */
const REWRITE_ISSUE =
  "I asked for a better version of this paragraph. If I said what should change, do that; otherwise make it more specific and clearer, with the same facts."

/** Notes whose sentence can simply go. */
const REMOVABLE = new Set([
  "repeated",
  "writingToApply",
  "perfectCandidate",
  "sawPosting",
  "lookForward",
  "resumeAttached",
  "atYourConvenience",
])

/** A part of the letter, editable in place: it reads as the page until hovered or focused. */
const PAGE_FIELD =
  "-mx-1 h-auto min-h-0 rounded-md border-transparent bg-transparent px-1 py-0.5 text-[13px] leading-[1.6] shadow-none text-neutral-900 hover:bg-neutral-100 focus-visible:bg-neutral-50 md:text-[13px] dark:bg-transparent dark:hover:bg-neutral-100"

const noteKey = (f: CoverLetterFinding) => `${f.note.id}|${f.paragraph ?? ""}|${f.excerpt ?? ""}`

/**
 * The last step: the letter laid out like the page it exports to, one
 * editable block per paragraph, with the check's notes beside the paragraph
 * they're about. A note can fix its passage in one click, or ask a question
 * and have the agent rewrite just that paragraph with the answer. The toolbar
 * switches the opening, counts words and exports. Edits are yours until saved.
 */
export function LetterEditor({
  applicationId,
  saved,
  company,
  checkContext,
  sender,
  applicationPath,
  reviseJobId,
  onChangeAnswers,
}: {
  applicationId: number
  saved: CoverLetter & { letter: string }
  company: string
  /** What the check compares the letter with: the posting, the resume, the voice. */
  checkContext: LetterContext
  sender: Sender
  applicationPath: string
  /** A paragraph rewrite already running (another tab, or before a reload). */
  reviseJobId: string | null
  /** Back to the questionnaire: at a step, or the last one. */
  onChangeAnswers: (at?: StepId) => void
}) {
  const t = useT()
  const [doc, setDoc] = useState<LetterDoc>(() => toDoc(saved.letter))
  const [baseline, setBaseline] = useState(() => fromDoc(toDoc(saved.letter)))
  const text = fromDoc(doc)
  const dirty = text !== baseline
  const save = useFetcher<SaveResult>()
  const clear = useFetcher<SaveResult>()
  const saving = save.state !== "idle"
  const saveError = save.data?.intent === "cover-letter-text" ? save.data.error : null
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const paragraphRefs = useRef<(HTMLTextAreaElement | null)[]>([])
  /** The paragraph being edited, which shows its guide. */
  const [focused, setFocused] = useState<number | null>(null)

  // The opening the letter came with, to switch back to after trying an alternative.
  const [firstOpening] = useState(() => toDoc(saved.letter).paragraphs[0] ?? "")

  // ---------- paragraph rewrites ----------
  const run = useAgentRun(reviseJobId)
  /** The paragraph being rewritten: where it is in the doc and in the saved letter, and its text when asked. */
  const [revising, setRevising] = useState<{ doc: number; saved: number; before: string; note: string } | null>(null)
  /** The agent may be writing the saved letter: don't save over it. */
  const agentWriting = run.busy || run.syncing
  // A rewrite from before this editor opened: which paragraph is unknown, so the whole letter waits.
  const locked = reviseJobId !== null && run.jobId === reviseJobId && agentWriting
  /** The text last sent to be saved, so a refused save isn't retried until it changes. */
  const sentText = useRef<string | null>(null)

  // The saved letter changed (saved here, or rewritten by the agent): take it in.
  useEffect(() => {
    const next = fromDoc(toDoc(saved.letter))
    if (next === baseline) return
    const rewritten =
      revising && run.status !== "failed" ? splitLetter(saved.letter).paragraphs[revising.saved] : undefined
    if (revising && rewritten && rewritten !== revising.before) {
      // Only the rewritten paragraph: other edits made meanwhile stay.
      setDoc((d) => setParagraph(d, revising.doc, rewritten))
      setRevising(null)
    } else if (!dirty) {
      setDoc(toDoc(saved.letter))
    }
    setBaseline(next)
    // Runs when the saved letter changes; the rest is read as it is then.
  }, [saved.letter])

  // A run that ended without changing the paragraph (declared after the effect
  // above, so a rewrite arriving in the same render is merged first).
  useEffect(() => {
    if (run.status === "done" && !run.syncing) setRevising(null)
  }, [run.status, run.syncing])

  // Saves on its own once typing stops, except while the agent rewrites a
  // paragraph (it writes the saved letter; the rewrite is merged in when it's done).
  useEffect(() => {
    if (!dirty || saving || agentWriting || !text.trim()) return
    if (saveError && text === sentText.current) return
    const timer = setTimeout(saveLetter, 1200)
    return () => clearTimeout(timer)
  }, [text, dirty, saving, agentWriting, saveError])

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const check = useMemo(() => checkCoverLetter(text, checkContext), [text, checkContext])
  const indexes = useMemo(() => paragraphIndexes(doc, text), [doc, text])
  const visible = check.findings.filter((f) => !dismissed.has(noteKey(f)) && f.rule !== "length")
  const placed = visible.map((f) => ({ finding: f, place: placeOf(f, indexes) }))
  const notesAt = (match: (p: NotePlace) => boolean) => placed.filter((n) => match(n.place)).map((n) => n.finding)

  const saveLetter = () => {
    sentText.current = text
    return save.submit({ intent: "cover-letter-text", letter: text }, { method: "post", action: applicationPath })
  }

  const exported = () =>
    letterExport({
      sender,
      company,
      recipientName: recipientParts(saved.answers.recipient).name,
      recipientTitle: recipientParts(saved.answers.recipient).title,
      letter: text,
    })
  const page = exported()

  const leave = (then: () => void) => {
    if (!dirty || confirm(t("coverLetter.editor.leaveConfirm"))) then()
  }

  // ---------- what each note offers ----------
  function fixesFor(f: CoverLetterFinding, place: NotePlace): QuickFix[] {
    const phrase = excerptText(f.excerpt)
    const id = f.note.id
    // Only the user knows how they're closing the gap: answer in the questionnaire, then rewrite.
    if (id === "gaps") {
      return [{ label: t("coverLetter.editor.addressGaps"), apply: () => leave(() => onChangeAnswers("extra")) }]
    }
    if (place.kind === "paragraph" && phrase) {
      const paragraph = doc.paragraphs[place.index]
      if (!paragraph.includes(phrase)) return []
      const set = (value: string) => setDoc((d) => setParagraph(d, place.index, value))
      const fixes: QuickFix[] = []
      if (id === "lookForward") {
        const line = t("coverLetter.editor.nextStepLine", { company })
        fixes.push({
          label: t("coverLetter.editor.useLine", { line }),
          apply: () => set(replaceSentence(paragraph, phrase, line)),
        })
      }
      if (REMOVABLE.has(id)) {
        fixes.push({
          label: t("coverLetter.editor.removeSentence"),
          apply: () => set(removeSentence(paragraph, phrase)),
        })
      }
      return fixes
    }
    if (id === "greetingMissing" || id === "greetingImpersonal") {
      const greeting = t("coverLetter.outline.dearHiringManager")
      return [
        { label: t("coverLetter.editor.useGreeting", { greeting }), apply: () => setDoc((d) => ({ ...d, greeting })) },
      ]
    }
    if (id === "signOffMissing" || id === "signOffName") {
      const signOff = t("coverLetter.outline.signOff", { name: sender.name })
      return [{ label: t("coverLetter.editor.addSignOff"), apply: () => setDoc((d) => ({ ...d, signOff })) }]
    }
    return []
  }

  function askFor(f: CoverLetterFinding, place: NotePlace): AskFix | null {
    const question = QUESTIONS[f.note.id]
    if (!question || place.kind !== "paragraph" || f.paragraph === undefined || !run.usable) return null
    const key = noteKey(f)
    const mine = revising?.note === key
    return {
      question: t(question),
      agentName: run.agentName,
      disabled: run.busy || saving,
      busy: mine && run.busy,
      error: mine && run.status === "failed" ? (run.job?.result ?? "") : null,
      run: async (answer) => {
        // The agent rewrites the saved letter: save edits first.
        if (dirty) await saveLetter()
        const before = splitLetter(text).paragraphs[f.paragraph!]
        setRevising({ doc: place.index, saved: f.paragraph!, before, note: key })
        run.start({
          task: "cover-letter-revise",
          applicationId: String(applicationId),
          paragraph: String(f.paragraph),
          issue: f.message,
          excerpt: excerptText(f.excerpt) ?? "",
          answer,
        })
      },
    }
  }

  /** A rewrite of paragraph `i` the user asked for themselves, not for a note. */
  async function rewriteParagraph(i: number, request: string) {
    // The agent rewrites the saved letter: save edits first.
    if (dirty) await saveLetter()
    const saved = indexes.indexOf(i)
    if (saved < 0) return
    setRevising({ doc: i, saved, before: splitLetter(text).paragraphs[saved], note: `rewrite-${i}` })
    run.start({
      task: "cover-letter-revise",
      applicationId: String(applicationId),
      paragraph: String(saved),
      issue: REWRITE_ISSUE,
      excerpt: "",
      answer: request,
    })
  }

  function showFor(f: CoverLetterFinding, place: NotePlace): (() => void) | null {
    const phrase = excerptText(f.excerpt)
    if (place.kind !== "paragraph" || !phrase) return null
    return () => {
      const area = paragraphRefs.current[place.index]
      const at = area?.value.indexOf(phrase) ?? -1
      if (!area || at < 0) return
      area.focus()
      area.setSelectionRange(at, at + phrase.length)
    }
  }

  const notes = (findings: CoverLetterFinding[]) =>
    findings.map((f) => {
      const place = placeOf(f, indexes)
      return (
        <NoteCard
          key={noteKey(f)}
          finding={f}
          fixes={locked ? [] : fixesFor(f, place)}
          ask={askFor(f, place)}
          onShow={showFor(f, place)}
          onDismiss={() => setDismissed((d) => new Set(d).add(noteKey(f)))}
        />
      )
    })

  // ---------- the checklist: every note, grouped by the part of the letter it's about ----------
  const groups: { key: string; label: string; findings: CoverLetterFinding[] }[] = [
    {
      key: "letter",
      label: t("coverLetter.editor.wholeLetter"),
      findings: notesAt((p) => p.kind === "letter" || p.kind === "greeting"),
    },
    ...doc.paragraphs.map((_, i) => ({
      key: `p${i}`,
      label: t("coverLetter.editor.paragraph", { n: i + 1 }),
      findings: notesAt((p) => p.kind === "paragraph" && p.index === i),
    })),
    { key: "signOff", label: t("coverLetter.editor.signOff"), findings: notesAt((p) => p.kind === "signOff") },
  ].filter((g) => g.findings.length > 0)

  // ---------- layout ----------
  const { minWords, maxWords } = COVER_LETTER_LIMITS
  const inRange = check.wordCount >= minWords && check.wordCount <= maxWords
  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-baseline gap-3.5">
          <h2 className="truncate text-[15px] font-semibold">{t("coverLetter.editor.heading", { company })}</h2>
          <span className="shrink-0 text-xs text-muted-foreground" aria-live="polite">
            {saveError
              ? t("coverLetter.editor.notSaved")
              : dirty || saving
                ? t("coverLetter.editor.saving")
                : t("coverLetter.editor.saved")}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            title={t("coverLetter.editor.wordsAim", { min: minWords, max: maxWords })}
            className={`pe-1.5 text-[13px] tabular-nums ${inRange ? "text-muted-foreground" : "text-amber-700 dark:text-amber-400"}`}
          >
            {t("coverLetter.editor.words", { count: check.wordCount })}
          </span>
          <ExportButtons build={exported} text={text} name={sender.name} company={company} />
        </div>
      </div>
      {saveError && (
        <p role="alert" className="text-sm text-destructive">
          {t("coverLetter.editor.saveError", { error: saveError })}
        </p>
      )}
      {/* Until they've made it theirs: gone at the first edit, back with a new draft. */}
      {!saved.editedAt && !dirty && (
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <IconPencil className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("coverLetter.editor.firstDraft")}
        </p>
      )}

      {locked && (
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
          <IconLoader2 className="size-3.5 animate-spin" aria-hidden />
          {t("coverLetter.editor.rewritingResumed", { agent: run.job?.agent ?? run.agentName })}
        </p>
      )}

      {/* Two columns, like the other tabs: the letter, and the checklist beside it (below it on narrow screens) */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 xl:grid-cols-2 xl:items-stretch">
        {/* Like the resume preview: as tall as the space below, scrolling inside it (100cqh: see AppShell). */}
        <div className="xl:sticky xl:top-0 xl:max-h-[100cqh] xl:overflow-y-auto xl:p-px xl:pb-2">
          <div className="relative flex flex-col rounded-lg bg-white px-4 py-8 text-[13px] leading-[1.6] text-neutral-900 shadow-sm ring-1 ring-black/10 sm:px-10 sm:py-10">
            <div>
              <div className="flex flex-col items-center gap-0.5 border-b border-neutral-200 pb-3 text-center">
                <p className="text-lg leading-snug font-bold">{sender.name}</p>
                {page.contacts.length > 0 && (
                  <p className="text-[11px] text-neutral-600">{page.contacts.join(" | ")}</p>
                )}
              </div>
              <div className="mt-3">
                <p>{page.date}</p>
                {page.recipient.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
              <Input
                aria-label={t("coverLetter.editor.greeting")}
                value={doc.greeting}
                readOnly={locked}
                onChange={(e) => setDoc((d) => ({ ...d, greeting: e.target.value }))}
                className={`mt-2 ${PAGE_FIELD}`}
              />
            </div>

            {doc.paragraphs.map((paragraph, i) => {
              const rewriting = revising?.doc === i && run.busy
              const mine = revising?.note === `rewrite-${i}`
              return (
                <div
                  key={i}
                  className="group pt-2"
                  onFocus={() => setFocused(i)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setFocused(null)
                  }}
                >
                  <Textarea
                    ref={(el) => {
                      paragraphRefs.current[i] = el
                    }}
                    aria-label={t("coverLetter.editor.paragraph", { n: i + 1 })}
                    value={paragraph}
                    aria-describedby={focused === i ? "paragraph-guide" : undefined}
                    readOnly={rewriting || locked}
                    maxLength={COVER_LETTER_LIMITS.letter}
                    onChange={(e) => setDoc((d) => setParagraph(d, i, e.target.value))}
                    onBlur={() => setDoc((d) => dropIfEmpty(d, i))}
                    onKeyDown={(e) => {
                      // Cmd/Ctrl+S saves now, as in any editor.
                      if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault()
                        if (dirty && !saving && !agentWriting) saveLetter()
                      }
                    }}
                    className={`${PAGE_FIELD} ${rewriting ? "animate-pulse opacity-60" : ""}`}
                  />
                  {run.usable && paragraph.trim() && (
                    <ParagraphRewrite
                      n={i + 1}
                      agentName={run.agentName}
                      disabled={agentWriting || saving}
                      busy={mine && run.busy}
                      error={mine && run.status === "failed" ? (run.job?.result ?? "") : null}
                      onRun={(request) => rewriteParagraph(i, request)}
                    />
                  )}
                  {/* Below the paragraph, so the text just clicked doesn't move. */}
                  {focused === i && (
                    <ParagraphGuide
                      id="paragraph-guide"
                      index={i}
                      count={doc.paragraphs.length}
                      paragraph={paragraph}
                    />
                  )}
                </div>
              )
            })}

            <div className="pt-2">
              <Textarea
                aria-label={t("coverLetter.editor.signOff")}
                value={doc.signOff}
                readOnly={locked}
                onChange={(e) => setDoc((d) => ({ ...d, signOff: e.target.value }))}
                className={PAGE_FIELD}
              />
            </div>
          </div>
        </div>

        <section
          aria-labelledby="letter-checklist"
          className="flex flex-col gap-3 rounded-lg border p-4 xl:sticky xl:top-0 xl:max-h-[100cqh] xl:overflow-y-auto"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 id="letter-checklist" className="text-sm font-medium">
              {t("coverLetter.editor.notesTitle")}
            </h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("coverLetter.editor.notesCount", { count: visible.length })}
            </span>
          </div>
          {groups.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("coverLetter.editor.nothingToFix")}</p>
          ) : (
            groups.map((g) => (
              <div key={g.key} className="flex flex-col gap-2">
                <p className="text-xs font-medium text-muted-foreground">{g.label}</p>
                {notes(g.findings)}
              </div>
            ))
          )}
        </section>
      </div>

      <p className="text-xs text-muted-foreground xl:max-w-3xl">{t("coverLetter.editor.checkHint")}</p>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => leave(() => onChangeAnswers())}>
          <IconPencil />
          {t("coverLetter.editor.changeAnswers")}
        </Button>
        <clear.Form
          method="post"
          action={applicationPath}
          onSubmit={(e) => {
            if (!confirm(t("coverLetter.editor.startOverConfirm"))) e.preventDefault()
          }}
        >
          <input type="hidden" name="intent" value="cover-letter-clear" />
          <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
            {t("coverLetter.editor.startOver")}
          </Button>
        </clear.Form>
      </div>
    </div>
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
  const t = useT()
  const [pdfState, setPdfState] = useState<"idle" | "busy" | "failed">("idle")
  const [copied, setCopied] = useState(false)

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-label={copied ? t("coverLetter.editor.copied") : t("coverLetter.editor.copyLetter")}
        onClick={async () => {
          await navigator.clipboard.writeText(text.trim())
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        {copied ? <IconCheck /> : <IconCopy />}
        {copied ? t("coverLetter.editor.copied") : t("coverLetter.editor.copy")}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          saveBlob(
            new Blob([letterAsText(build())], { type: "text/plain;charset=utf-8" }),
            letterFileName(name, company, "txt"),
          )
        }
      >
        <IconFileText />
        .txt
      </Button>
      <Button
        size="sm"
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
        {pdfState === "failed" ? t("coverLetter.editor.pdfFailed") : t("coverLetter.editor.pdf")}
      </Button>
    </>
  )
}
