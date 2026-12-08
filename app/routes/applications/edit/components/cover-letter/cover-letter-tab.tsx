import { useEffect, useMemo, useRef, useState } from "react"
import { useFetcher } from "react-router"

import { aboutIsEmpty, AboutYouFields, EMPTY_ABOUT_YOU } from "~/components/about-you-form"
import { Button } from "~/components/ui/button"
import { EMPTY_ANSWERS, type AboutYou, type CoverLetter, type CoverLetterAnswers } from "~/lib/cover-letter"
import { rankForNeed, type CoverLetterHints } from "~/lib/cover-letter-hints"
import type { Profile } from "~/lib/db/profile.server"
import { useT } from "~/lib/i18n"
import type { RankedBullet } from "~/lib/job-match"
import { GenerateLetter } from "./generate-letter"
import { LetterEditor } from "./letter-editor"
import type { Sender } from "./letter-export"
import { LetterOutline } from "./letter-outline"
import { SuggestionsRun } from "./suggestions-run"
import { unaddressedGaps } from "~/lib/cover-letter-check"
import { resumeLinesOf } from "~/lib/cover-letter-copy-check"

import { pickLine, type LineSource } from "./line-pick"
import { firstStep, matchAnswered, stepAnswered, stepsFor, thinParts, whyAnswered, type StepId } from "./steps"
import { ExtraStep, MatchStep, WhoFor, WhyStep } from "./wizard-steps"

/** What the page's loader prepares for the Cover letter tab. */
export type CoverLetterSetup = {
  saved: CoverLetter | null
  aboutYou: AboutYou | null
  /** The posting's requirements: what body paragraph 1 can answer. */
  requirements: string[]
  /** Each work-history line's context, by its text: what its box starts with. */
  notes: Record<string, string>
  /** Resume lines for the body paragraphs, best evidence first. */
  candidates: RankedBullet[]
  /** Chips for the questions: the job's duties and gaps, short bullet labels. */
  hints: CoverLetterHints | null
  /** The posting mentions working on site or hybrid. */
  onsite: boolean
  /** The letter check compares the letter with these. */
  jobDescription: string
  resume: Profile
  /** An agent run writing this letter right now, if any. */
  agentJobId: string | null
  /** An agent run improving the suggestions right now, if any. */
  hintsJobId: string | null
  /** An agent run rewriting a paragraph of the letter right now, if any. */
  reviseJobId: string | null
  /** Your name and contact details, for the exported letter's header. */
  sender: Sender
}

type SaveResult = { intent: string; error: string | null }

/**
 * The Cover letter tab: a questionnaire (one step per screen, answers saved as
 * you go) beside an outline of the letter it feeds, ending in writing the
 * letter. Shows the letter when one is saved, with a way back into the answers.
 */
export function CoverLetterTab({
  applicationId,
  company,
  role,
  setup,
  active,
}: {
  applicationId: number
  company: string
  role: string
  setup: CoverLetterSetup
  /** The tab is the one open. */
  active: boolean
}) {
  const t = useT()
  const applicationPath = `/applications/${applicationId}/edit`
  const [answers, setAnswers] = useState<CoverLetterAnswers>(() =>
    setup.saved ? withDefaults(setup.saved.answers, setup) : firstAnswers(setup),
  )
  const [about, setAbout] = useState<AboutYou>(setup.aboutYou ?? EMPTY_ABOUT_YOU)
  // Fixed for this visit: About you stays in the list once it's been answered here.
  const [steps] = useState(() => stepsFor(setup.aboutYou !== null))
  const [step, setStep] = useState<StepId>(() => firstStep(setup.aboutYou, answers))
  const [furthest, setFurthest] = useState(() => steps.findIndex((s) => s.id === step))
  const [showLetter, setShowLetter] = useState(Boolean(setup.saved?.letter))
  // After moving to another step, scroll back to the step bar.
  const navRef = useRef<HTMLElement>(null)
  const [scrollUp, setScrollUp] = useState(false)
  useEffect(() => {
    if (!scrollUp) return
    scrollToTop(navRef.current)
    setScrollUp(false)
  }, [scrollUp, step, showLetter])

  const answersFetcher = useFetcher<SaveResult>({
    key: `cover-letter-answers-${applicationId}`,
  })
  const aboutFetcher = useFetcher<SaveResult>({
    key: `about-you-${applicationId}`,
  })
  const saveError = answersFetcher.data?.error ?? aboutFetcher.data?.error ?? null

  // A new letter (drafted here, or written by an agent): show it.
  const generatedAt = setup.saved?.generatedAt ?? null
  const [seenGeneratedAt, setSeenGeneratedAt] = useState(generatedAt)
  useEffect(() => {
    if (generatedAt && generatedAt !== seenGeneratedAt) {
      setSeenGeneratedAt(generatedAt)
      setShowLetter(true)
    }
  }, [generatedAt, seenGeneratedAt])

  // The posting's required skills the resume doesn't show: the check and the Write step warn while none is addressed.
  const requiredGaps = useMemo(
    () => (setup.hints?.gaps ?? []).filter((g) => g.level === "required").map((g) => g.label),
    [setup.hints],
  )
  const checkContext = useMemo(
    () => ({
      company,
      gaps: { required: requiredGaps, picked: answers.gaps },
      copy: { resumeLines: resumeLinesOf(setup.resume), posting: setup.jobDescription, names: [company, role] },
      avoidWords: about.avoidWords,
    }),
    [company, role, requiredGaps, answers.gaps, setup.resume, setup.jobDescription, about.avoidWords],
  )

  const labels = useMemo(
    () => new Map((setup.hints?.bulletLabels ?? []).map((l) => [l.bullet, l.label])),
    [setup.hints],
  )
  const bulletLabel = (bullet: string) => labels.get(bullet) ?? bullet
  const lines: LineSource = useMemo(
    () => ({ candidates: setup.candidates, labels, notes: setup.notes }),
    [setup.candidates, labels, setup.notes],
  )

  const index = steps.findIndex((s) => s.id === step)
  const current = steps[index]
  const last = index === steps.length - 1
  const ready = whyAnswered(answers) && matchAnswered(answers)

  const change = (patch: Partial<CoverLetterAnswers>) => setAnswers((a) => ({ ...a, ...patch }))

  // What was last sent to be saved: typing is saved once it stops or the box loses focus.
  const answersJson = JSON.stringify(answers)
  const aboutJson = JSON.stringify(about)
  const sent = useRef({ answers: answersJson, about: aboutJson })
  const unsent = useRef(false)
  unsent.current = answersJson !== sent.current.answers || aboutJson !== sent.current.about

  function saveChanges() {
    if (aboutJson !== sent.current.about) {
      sent.current.about = aboutJson
      aboutFetcher.submit({ intent: "about-you", aboutYou: aboutJson }, { method: "post", action: applicationPath })
    }
    if (answersJson !== sent.current.answers) {
      sent.current.answers = answersJson
      answersFetcher.submit(
        { intent: "cover-letter-answers", answers: answersJson },
        { method: "post", action: applicationPath },
      )
    }
  }

  useEffect(() => {
    const timer = setTimeout(saveChanges, 1200)
    return () => clearTimeout(timer)
  }, [answersJson, aboutJson])

  // Warn before closing or reloading with something not sent yet.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (unsent.current) e.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [])

  function save(toSave = answers) {
    const json = JSON.stringify(toSave)
    sent.current = { answers: json, about: step === "about-you" ? aboutJson : sent.current.about }
    if (step === "about-you") {
      aboutFetcher.submit(
        { intent: "about-you", aboutYou: JSON.stringify(about) },
        { method: "post", action: applicationPath },
      )
    }
    return answersFetcher.submit(
      { intent: "cover-letter-answers", answers: json },
      { method: "post", action: applicationPath },
    )
  }

  function goTo(next: StepId, from = answers) {
    const i = steps.findIndex((s) => s.id === next)
    // Moving past a body paragraph's step accepts what's there.
    const passed = (["match", "extra"] as const).filter(
      (id) => !from.accepted.includes(id) && steps.findIndex((s) => s.id === id) < i,
    )
    const updated = passed.length ? { ...from, accepted: [...from.accepted, ...passed] } : from
    setAnswers(updated)
    save(updated)
    setStep(next)
    setFurthest((f) => Math.max(f, i))
    setScrollUp(true)
  }

  /** Skipping leaves out a suggested line the user never accepted, changed or added to. */
  function skip(next: StepId) {
    const { bullet, happened } = answers.extra ?? {}
    const untouched =
      step === "extra" &&
      !answers.accepted.includes("extra") &&
      bullet &&
      bullet === firstAnswers(setup).extra?.bullet &&
      (!happened || happened === setup.notes[bullet.trim()])
    goTo(next, untouched ? { ...answers, extra: null } : answers)
  }

  // Start over deleted the letter and the answers: start afresh.
  const hadSaved = useRef(setup.saved !== null)
  useEffect(() => {
    if (setup.saved === null && hadSaved.current) {
      const fresh = firstAnswers(setup)
      setAnswers(fresh)
      // Nothing to save until they change something.
      sent.current.answers = JSON.stringify(fresh)
      setStep(firstStep(setup.aboutYou, fresh))
      setFurthest(0)
      setShowLetter(false)
    }
    hadSaved.current = setup.saved !== null
  }, [setup])

  if (showLetter && setup.saved?.letter) {
    return (
      <LetterEditor
        // A new letter (rewritten, or drafted again) replaces what's in the editor.
        key={setup.saved.generatedAt ?? "letter"}
        applicationId={applicationId}
        reviseJobId={setup.reviseJobId}
        saved={{ ...setup.saved, letter: setup.saved.letter }}
        company={company}
        checkContext={checkContext}
        sender={setup.sender}
        applicationPath={applicationPath}
        onChangeAnswers={(at) => {
          setStep(at ?? steps[steps.length - 1].id)
          setFurthest(steps.length - 1)
          setShowLetter(false)
          setScrollUp(true)
        }}
      />
    )
  }

  const nextStep = steps[index + 1]
  const skipping = step === "about-you" && aboutIsEmpty(about)

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-muted-foreground lg:text-end">{t("coverLetter.intro")}</p>
      <nav ref={navRef} aria-label={t("coverLetter.stepsLabel")}>
        <ol
          className="grid gap-2"
          style={{
            gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
          }}
        >
          {steps.map((s, i) => {
            const reachable = i <= furthest
            const here = s.id === step
            const answered =
              s.id === "about-you"
                ? !aboutIsEmpty(about)
                : stepAnswered(s.id, answers)
            // Body paragraphs start with suggested lines: those count once accepted, or used in a letter.
            const done =
              answered &&
              ((s.id !== "match" && s.id !== "extra") || answers.accepted.includes(s.id) || Boolean(setup.saved?.letter))
            // Solid once done; hollow for a step passed without answers, so skipped ones stand out.
            const bar = done
              ? "bg-primary"
              : here
                ? "bg-primary/30"
                : !answered && i <= furthest
                  ? "border border-dashed border-primary/60"
                  : "bg-muted"
            return (
              <li key={s.id} className="min-w-0">
                <button
                  type="button"
                  disabled={!reachable}
                  aria-current={here ? "step" : undefined}
                  onClick={() => goTo(s.id)}
                  className="flex w-full flex-col gap-1.5 text-left text-xs text-muted-foreground disabled:pointer-events-none aria-[current=step]:font-semibold aria-[current=step]:text-foreground"
                >
                  <span className="truncate">
                    <span className="tabular-nums">{i + 1}</span>
                    <span className="hidden sm:inline"> · {t(s.label)}</span>
                    {!answered && i <= furthest && !here && (
                      <span className="sr-only"> ({t("coverLetter.skipped")})</span>
                    )}
                  </span>
                  <span aria-hidden className={`block h-1.5 w-full rounded-full ${bar}`} />
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 xl:grid-cols-2">
        <section
          aria-labelledby="cover-letter-step"
          onBlur={saveChanges}
          className="flex min-w-0 flex-col gap-6 rounded-2xl border px-5 py-6 sm:px-6.5"
        >
          <header className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {t("coverLetter.stepOf", { n: index + 1, total: steps.length })} ·{" "}
              {t(current.required ? "coverLetter.required" : "coverLetter.optional")}
            </p>
            <h2 id="cover-letter-step" className="text-[22px] leading-tight font-semibold">
              {t(current.label)}
            </h2>
            {/* Mounted on every step, so a run keeps being followed; it shows only where there are chips. */}
            <div className={step === "why" || step === "extra" ? "mt-1" : "hidden"}>
              <SuggestionsRun applicationId={applicationId} hints={setup.hints} runningJobId={setup.hintsJobId} active={active} />
            </div>
          </header>

          {step === "about-you" && (
            <AboutYouFields value={about} onChange={setAbout} />
          )}
          {step === "why" && (
            <WhyStep answers={answers} onChange={change} company={company} duties={setup.hints?.duties ?? []} />
          )}
          {step === "match" && (
            <MatchStep
              answers={answers}
              onChange={change}
              source={lines}
              requirements={setup.requirements}
              duties={setup.hints?.duties ?? []}
              resume={setup.resume}
            />
          )}
          {step === "extra" && (
            <ExtraStep
              answers={answers}
              onChange={change}
              source={lines}
              gaps={setup.hints?.gaps ?? []}
              onsite={setup.onsite}
            />
          )}
          {step === "write" && <WhoFor answers={answers} onChange={change} />}

          {last && (
            <GenerateLetter
              applicationId={applicationId}
              applicationPath={applicationPath}
              answersJson={JSON.stringify(answers)}
              ready={ready}
              hasLetter={Boolean(setup.saved?.letter)}
              activeJobId={setup.agentJobId}
              saveAnswers={save}
              missingGaps={unaddressedGaps(checkContext.gaps)}
              thin={thinParts(answers)}
              onGoTo={goTo}
            />
          )}

          <footer className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">
            {index > 0 && (
              <Button variant="ghost" className="-ms-2.5" onClick={() => goTo(steps[index - 1].id)}>
                {t("coverLetter.back")}
              </Button>
            )}
            {setup.saved?.letter && (
              <Button
                variant="ghost"
                onClick={() => {
                  save()
                  setShowLetter(true)
                }}
              >
                {t("coverLetter.backToLetter")}
              </Button>
            )}
            {nextStep && (
              <div className="ms-auto flex items-center gap-4">
                {(skipping || !current.required) && (
                  <button
                    type="button"
                    onClick={() => skip(nextStep.id)}
                    className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    {skipping ? t("coverLetter.skipForNow") : t("coverLetter.skipStep")}
                  </button>
                )}
                <Button onClick={() => goTo(nextStep.id)}>{t("coverLetter.next", { step: t(nextStep.label) })}</Button>
              </div>
            )}
            {saveError && (
              <p role="alert" className="w-full text-sm text-destructive">
                {t("coverLetter.saveError", { error: saveError })}
              </p>
            )}
          </footer>
        </section>

        <div className="xl:sticky xl:top-0">
          <LetterOutline
            answers={answers}
            aboutYou={about}
            active={current.feeds}
            name={setup.sender.name}
            bulletLabel={bulletLabel}
          />
        </div>
      </div>
    </div>
  )
}

/**
 * A fresh start, with their context: for body paragraph 1 the line closest to
 * the first requirement, for body paragraph 2 the best other line.
 */
function firstAnswers(setup: CoverLetterSetup): CoverLetterAnswers {
  const need = setup.requirements[0] ?? null
  const best = rankForNeed(setup.candidates, need, setup.resume).lines[0]
  const next = setup.candidates.find((c) => c.text !== best?.text)
  return {
    ...EMPTY_ANSWERS,
    need,
    match: best ? pickLine(best.text, setup.notes) : null,
    extra: next ? pickLine(next.text, setup.notes) : null,
  }
}

/** Saved answers, with the first requirement if none is chosen. */
function withDefaults(answers: CoverLetterAnswers, setup: CoverLetterSetup): CoverLetterAnswers {
  return { ...answers, need: answers.need ?? setup.requirements[0] ?? null }
}

/** Scrolls the area `el` scrolls in back to its top: the app shell's content area, not the window. */
function scrollToTop(el: HTMLElement | null) {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) {
      node.scrollTo({ top: 0 })
      return
    }
  }
  window.scrollTo({ top: 0 })
}
