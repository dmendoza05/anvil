import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck, IconCopy, IconDownload, IconFileText, IconLoader2, IconPencil } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import { checkCoverLetter, splitLetter, type CoverLetterFinding, type LetterContext } from "~/lib/cover-letter-check"
import { COVER_LETTER_LIMITS, recipientParts, type CoverLetter, type OpeningKind } from "~/lib/cover-letter"
import { useT, type MessageKey } from "~/lib/i18n"
import {
  dropIfEmpty,
  excerptText,
  fromDoc,
  paragraphIndexes,
  placeOf,
  removeSentence,
  replaceDashes,
  replaceSentence,
  setParagraph,
  toDoc,
  type LetterDoc,
  type NotePlace,
} from "./letter-doc"
import { letterAsText, letterExport, letterFileName, saveBlob, type Sender } from "./letter-export"
import { NoteCard, type AskFix, type QuickFix } from "./letter-notes"
import { useAgentRun } from "./use-agent-run"

type SaveResult = { intent: string; error: string | null }

/** The question a note asks, for the passages only the user can make personal. */
const QUESTIONS: Record<string, MessageKey> = {
  resumeEcho: "coverLetter.editor.questions.whatHappened",
  postingEcho: "coverLetter.editor.questions.yourWords",
  toolList: "coverLetter.editor.questions.oneTool",
  toolsInParagraph: "coverLetter.editor.questions.oneTool",
  matchNarration: "coverLetter.editor.questions.example",
  stockPhrase: "coverLetter.editor.questions.outLoud",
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

/** Notes whose sentence can simply go. */
const REMOVABLE = new Set([
  "stockPhrase",
  "matchNarration",
  "writingToApply",
  "perfectCandidate",
  "sawPosting",
  "lookForward",
  "resumeAttached",
  "atYourConvenience",
])

/** A part of the letter, editable in place: it reads as the page until hovered or focused. */
const PAGE_FIELD =
  "-mx-1 h-auto min-h-0 rounded-md border-transparent bg-transparent px-1 py-0.5 text-[13px] leading-[1.6] shadow-none hover:bg-muted/50 focus-visible:bg-muted/30 md:text-[13px] dark:bg-transparent"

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
  onChangeAnswers: () => void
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

  // The opening the letter came with, to switch back to after trying an alternative.
  const [firstOpening] = useState(() => toDoc(saved.letter).paragraphs[0] ?? "")

  // ---------- paragraph rewrites ----------
  const run = useAgentRun(reviseJobId)
  /** The paragraph being rewritten: where it is in the doc, and in the saved letter. */
  const [revising, setRevising] = useState<{ doc: number; saved: number; note: string } | null>(null)

  // The saved letter changed (saved here, or rewritten by the agent): take it in.
  useEffect(() => {
    const next = fromDoc(toDoc(saved.letter))
    if (next === baseline) return
    if (revising && run.status === "done") {
      // Only the rewritten paragraph: other edits made meanwhile stay.
      const rewritten = splitLetter(saved.letter).paragraphs[revising.saved]
      if (rewritten) setDoc((d) => setParagraph(d, revising.doc, rewritten))
      setRevising(null)
    } else if (!dirty) {
      setDoc(toDoc(saved.letter))
    }
    setBaseline(next)
    // Runs when the saved letter changes; the rest is read as it is then.
  }, [saved.letter])

  // Saves on its own once typing stops, except while the agent rewrites a
  // paragraph (it writes the saved letter; the rewrite is merged in when it's done).
  useEffect(() => {
    if (!dirty || saving || run.busy || revising || !text.trim()) return
    const timer = setTimeout(saveLetter, 1200)
    return () => clearTimeout(timer)
  }, [text, dirty, saving, run.busy, revising])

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

  const saveLetter = () =>
    save.submit({ intent: "cover-letter-text", letter: text }, { method: "post", action: applicationPath })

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
    if (id === "dashes") {
      return [
        {
          label: t("coverLetter.editor.replaceDashes"),
          apply: () => setDoc((d) => ({ ...d, paragraphs: d.paragraphs.map(replaceDashes) })),
        },
      ]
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
        setRevising({ doc: place.index, saved: f.paragraph!, note: key })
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
          fixes={fixesFor(f, place)}
          ask={askFor(f, place)}
          onShow={showFor(f, place)}
          onDismiss={() => setDismissed((d) => new Set(d).add(noteKey(f)))}
        />
      )
    })

  // ---------- where the notes go ----------
  const wide = useWideLayout()
  const pageRef = useRef<HTMLDivElement>(null)
  const anchors = useRef<Record<string, HTMLElement | null>>({})
  const groupRefs = useRef<Record<string, HTMLElement | null>>({})
  const anchor = (key: string) => (el: HTMLElement | null) => {
    anchors.current[key] = el
  }
  const groups: Record<string, CoverLetterFinding[]> = {
    letter: notesAt((p) => p.kind === "letter" || p.kind === "greeting"),
    ...Object.fromEntries(
      doc.paragraphs.map((_, i) => [`p${i}`, notesAt((p) => p.kind === "paragraph" && p.index === i)]),
    ),
    signOff: notesAt((p) => p.kind === "signOff"),
  }
  // The letter's group always shows: it carries the Notes heading.
  const groupKeys = Object.keys(groups).filter((k) => k === "letter" || groups[k].length > 0)

  function noteGroup(key: string) {
    const list = notes(groups[key] ?? [])
    if (key !== "letter") return list
    return (
      <>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium">{t("coverLetter.editor.notesTitle")}</h3>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("coverLetter.editor.notesCount", { count: visible.length })}
          </span>
        </div>
        {visible.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("coverLetter.editor.nothingToFix")}</p>
        ) : (
          list
        )}
      </>
    )
  }

  // Each group starts level with its part of the letter, or just below the group above it.
  const [tops, setTops] = useState<Record<string, number>>({})
  const [marginHeight, setMarginHeight] = useState(0)
  const [pageHeight, setPageHeight] = useState(0)
  const layoutNotes = () => {
    if (!wide || !pageRef.current) return
    const next: Record<string, number> = {}
    let bottom = -Infinity
    for (const key of groupKeys) {
      const at = anchors.current[key]
      const group = groupRefs.current[key]
      if (!at || !group) continue
      const top = Math.max(at.offsetTop - (key === "letter" ? 40 : 0), bottom + 8, 0)
      next[key] = top
      bottom = top + group.offsetHeight
    }
    const height = Math.max(bottom, 0)
    const ownHeight = pageRef.current.offsetHeight - Math.max(0, marginHeight - pageHeight)
    if (JSON.stringify(next) !== JSON.stringify(tops)) setTops(next)
    if (height !== marginHeight) setMarginHeight(height)
    if (ownHeight !== pageHeight) setPageHeight(ownHeight)
  }
  useLayoutEffect(layoutNotes)
  useEffect(() => {
    if (!wide) return
    const observer = new ResizeObserver(() => layoutNotes())
    if (pageRef.current) observer.observe(pageRef.current)
    for (const el of Object.values(groupRefs.current)) if (el) observer.observe(el)
    return () => observer.disconnect()
  })

  // ---------- layout ----------
  const { minWords, maxWords } = COVER_LETTER_LIMITS
  const inRange = check.wordCount >= minWords && check.wordCount <= maxWords
  const openings: { kind: OpeningKind | null; text: string }[] = [
    { kind: saved.approach?.opening ?? null, text: firstOpening },
    ...saved.alternatives.map((a) => ({ kind: a.opening, text: a.text })),
  ].filter((o, i, all) => o.text.trim() && all.findIndex((x) => x.text.trim() === o.text.trim()) === i)

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-2xl border bg-muted/60">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-background px-4 py-3 sm:px-6">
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
          {openings.length > 1 && (
            <div
              role="group"
              aria-label={t("coverLetter.editor.opening")}
              className="flex flex-wrap items-center gap-1 rounded-[10px] bg-muted p-[3px] text-xs"
            >
              <span className="px-2 text-muted-foreground">{t("coverLetter.editor.opening")}</span>
              {openings.map((o, i) => {
                const active = doc.paragraphs[0]?.trim() === o.text.trim()
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={active}
                    title={o.text}
                    onClick={() => setDoc((d) => ({ ...d, paragraphs: [o.text, ...d.paragraphs.slice(1)] }))}
                    className="rounded-[7px] px-2.5 py-1.5 hover:text-foreground aria-pressed:bg-background aria-pressed:shadow-xs"
                  >
                    {o.kind ? t(`coverLetter.openings.${o.kind}`) : t("coverLetter.editor.yourOpening")}
                  </button>
                )
              })}
            </div>
          )}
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
          <p role="alert" className="border-b bg-background px-6 py-2 text-sm text-destructive">
            {t("coverLetter.editor.saveError", { error: saveError })}
          </p>
        )}

        <div className="px-4 py-6 sm:px-6">
          {/* The page, with its notes beside each part: in a margin on wide screens, under the part on narrow ones */}
          <div className="grid grid-cols-[minmax(0,1fr)] items-start justify-center gap-5 xl:grid-cols-[minmax(0,40rem)_18.75rem]">
            <div
              ref={pageRef}
              className="relative flex flex-col rounded-sm bg-background px-6 py-10 text-[13px] leading-[1.6] shadow-sm sm:px-13"
            >
              <div ref={anchor("letter")}>
                <div className="flex flex-col items-center gap-0.5 border-b pb-3 text-center">
                  <p className="text-lg leading-snug font-bold">{sender.name}</p>
                  {page.contacts.length > 0 && (
                    <p className="text-[11px] text-muted-foreground">{page.contacts.join(" | ")}</p>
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
                  onChange={(e) => setDoc((d) => ({ ...d, greeting: e.target.value }))}
                  className={`mt-2 ${PAGE_FIELD}`}
                />
              </div>
              {!wide && <div className="my-3 flex flex-col gap-2">{noteGroup("letter")}</div>}

              {doc.paragraphs.map((paragraph, i) => {
                const rewriting = revising?.doc === i && run.busy
                return (
                  <div key={i} ref={anchor(`p${i}`)} className="pt-2">
                    <Textarea
                      ref={(el) => {
                        paragraphRefs.current[i] = el
                      }}
                      aria-label={t("coverLetter.editor.paragraph", { n: i + 1 })}
                      value={paragraph}
                      readOnly={rewriting}
                      maxLength={COVER_LETTER_LIMITS.letter}
                      onChange={(e) => setDoc((d) => setParagraph(d, i, e.target.value))}
                      onBlur={() => setDoc((d) => dropIfEmpty(d, i))}
                      onKeyDown={(e) => {
                        // Cmd/Ctrl+S saves now, as in any editor.
                        if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault()
                          if (dirty && !saving && !run.busy) saveLetter()
                        }
                      }}
                      className={`${PAGE_FIELD} ${rewriting ? "animate-pulse opacity-60" : ""}`}
                    />
                    {!wide && <div className="mt-2 flex flex-col gap-2 empty:hidden">{noteGroup(`p${i}`)}</div>}
                  </div>
                )
              })}

              <div ref={anchor("signOff")} className="pt-2">
                <Textarea
                  aria-label={t("coverLetter.editor.signOff")}
                  value={doc.signOff}
                  onChange={(e) => setDoc((d) => ({ ...d, signOff: e.target.value }))}
                  className={PAGE_FIELD}
                />
                {!wide && <div className="mt-2 flex flex-col gap-2 empty:hidden">{noteGroup("signOff")}</div>}
              </div>
              {/* Notes run past the page's end: keep the page as long as its margin. */}
              {wide && <div aria-hidden style={{ height: Math.max(0, marginHeight - pageHeight) }} />}
            </div>

            {wide && (
              <div className="relative" style={{ height: marginHeight }}>
                {groupKeys.map((key) => (
                  <div
                    key={key}
                    ref={(el) => {
                      groupRefs.current[key] = el
                    }}
                    className="absolute inset-x-0 flex flex-col gap-2"
                    style={{ top: tops[key] ?? 0, visibility: key in tops ? "visible" : "hidden" }}
                  >
                    {noteGroup(key)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground xl:max-w-3xl">{t("coverLetter.editor.checkHint")}</p>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => leave(onChangeAnswers)}>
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

      {saved.talkingPoints.length > 0 && (
        <section className="flex flex-col gap-2 text-sm xl:max-w-3xl">
          <h3 className="font-medium">{t("coverLetter.editor.talkingPoints")}</h3>
          <p className="text-xs text-muted-foreground">{t("coverLetter.editor.talkingPointsHint")}</p>
          <ul className="list-disc space-y-1 pl-5">
            {saved.talkingPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
      )}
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

/** Wide enough for the notes to sit in a margin beside the page (Tailwind's xl). */
function useWideLayout(): boolean {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1280px)")
    const update = () => setWide(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return wide
}
