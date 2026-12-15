import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useFetcher } from "react-router"

import { aboutIsEmpty, AboutYouFields, EMPTY_ABOUT_YOU } from "~/components/about-you-form"
import { useCanRunAgent } from "~/components/claude-run"
import { Button } from "~/components/ui/button"
import { EMPTY_ANSWERS, type AboutYou, type CoverLetter, type CoverLetterAnswers, type DrawOn, type JobBaseLetter, type BaseDraftState, pickedStory, secondStory } from "~/lib/cover-letter"
import type { CoverLetterHints } from "~/lib/cover-letter-hints"
import type { Profile } from "~/lib/db/profile.server"
import { useT } from "~/lib/i18n"
import { GenerateLetter } from "./generate-letter"
import { LetterEditor } from "./letter-editor"
import type { Sender } from "~/lib/letter-export"
import { LetterOutline } from "./letter-outline"
import { SuggestionsRun } from "./suggestions-run"
import { unaddressedGaps } from "~/lib/cover-letter-check"
import { resumeLinesOf } from "~/lib/cover-letter-copy-check"
import { firstStep, stepAnswered, stepsFor, thinParts, whyAnswered, type StepId } from "./steps"
import type { SkillNoteForLetter } from "~/lib/cover-letter-draw-on"
import { DrawOnStep, ExtraStep, MatchStep, WhoFor, WhyStep } from "./wizard-steps"

/** What the page's loader prepares for the Cover letter tab. */
export type CoverLetterSetup = {
  saved: CoverLetter | null
  aboutYou: AboutYou | null
  /** The base letter, with this job's company and role filled in. */
  baseLetter: JobBaseLetter | null
  /** Whether the base letter is drafted and up to date; null: no achievements yet. */
  baseDraft: BaseDraftState | null
  /** The posting's requirements: what body paragraph 1 can answer. */
  requirements: string[]
  /** The resume facts to pick from, and the ones preselected for this posting. */
  drawOn: { options: DrawOn; suggested: DrawOn; newerSkills: string[] }
  /** Ratings and explanations from the Skills page, by lowercase skill name. */
  skillNotes: Record<string, SkillNoteForLetter>
  /** Required degrees the resume's education doesn't show. */
  degreeGaps: string[]
  /** Chips for the questions: the job's duties and gaps. */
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
  // Without AI there's no base draft to make: each letter uses the achievements as written.
  const canRun = useCanRunAgent()
  const applicationPath = `/applications/${applicationId}/edit`
  const [answers, setAnswers] = useState<CoverLetterAnswers>(() =>
    setup.saved ? withDefaults(setup.saved.answers, setup) : firstAnswers(setup),
  )
  const [about, setAbout] = useState<AboutYou>(setup.aboutYou ?? EMPTY_ABOUT_YOU)
  // Fixed for this visit: About you stays in the list once it's been answered here.
  const [steps] = useState(() => stepsFor(setup.aboutYou !== null))
  const [step, setStep] = useState<StepId>(() => firstStep(setup.aboutYou, answers, setup.baseLetter))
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

  const index = steps.findIndex((s) => s.id === step)
  const current = steps[index]
  const last = index === steps.length - 1
  const ready = whyAnswered(answers)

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
    setAnswers(from)
    save(from)
    setStep(next)
    setFurthest((f) => Math.max(f, i))
    setScrollUp(true)
  }

  // Start over deleted the letter and the answers: start afresh.
  const hadSaved = useRef(setup.saved !== null)
  useEffect(() => {
    if (setup.saved === null && hadSaved.current) {
      const fresh = firstAnswers(setup)
      setAnswers(fresh)
      // Nothing to save until they change something.
      sent.current.answers = JSON.stringify(fresh)
      setStep(firstStep(setup.aboutYou, fresh, setup.baseLetter))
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
      <p className="text-xs text-muted-foreground lg:text-end">
        {t("coverLetter.intro")}{" "}
        <Link to="/cover-letter" className="font-medium text-foreground underline underline-offset-4">
          {t(setup.baseLetter ? "coverLetter.base.editBase" : "coverLetter.base.write")}
        </Link>
      </p>
      {canRun && (setup.baseDraft === "none" || setup.baseDraft === "behind") && (
        <p role="note" className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          {t(setup.baseDraft === "none" ? "coverLetter.base.tabNoDraft" : "coverLetter.base.tabBehind")}{" "}
          <Link to="/cover-letter" className="font-medium underline underline-offset-4">
            {t("coverLetter.base.tabOpen")}
          </Link>
        </p>
      )}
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
                : // Preselected picks and base letter cover only count once they've been there.
                  s.id === "draw-on"
                  ? stepAnswered(s.id, answers, null) && i <= furthest
                  : stepAnswered(s.id, answers, null) || (i <= furthest && stepAnswered(s.id, answers, setup.baseLetter))
            // Solid once done; hollow for a step passed without answers, so skipped ones stand out.
            const bar = answered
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
          {step === "draw-on" && (
            <DrawOnStep answers={answers} onChange={change} options={setup.drawOn.options} skillNotes={setup.skillNotes} />
          )}
          {step === "match" && (
            <MatchStep
              answers={answers}
              onChange={change}
              requirements={setup.requirements}
              stories={
                setup.baseLetter?.stories.map((s) => ({ value: s.id, label: s.where ? `${s.where}: ${s.label}` : s.label })) ??
                []
              }
              picked={pickedStory(setup.baseLetter, answers.baseStory)?.id ?? null}
              duties={setup.hints?.duties ?? []}
            />
          )}
          {step === "extra" && (
            <ExtraStep
              answers={answers}
              onChange={change}
              gaps={setup.hints?.gaps ?? []}
              newerSkills={setup.drawOn.newerSkills}
              degreeGaps={setup.degreeGaps}
              onsite={setup.onsite}
              stories={(setup.baseLetter?.stories ?? [])
                .filter((s) => s.id !== pickedStory(setup.baseLetter, answers.baseStory)?.id)
                .map((s) => ({ value: s.id, label: s.where ? `${s.where}: ${s.label}` : s.label }))}
              picked={secondStory(setup.baseLetter, answers.baseStory, answers.secondBaseStory)?.id ?? null}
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
              thin={thinParts(answers, setup.baseLetter)}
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
                    onClick={() => goTo(nextStep.id)}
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
            baseLetter={setup.baseLetter}
            active={current.feeds}
            name={setup.sender.name}
          />
        </div>
      </div>
    </div>
  )
}

/** A fresh start: the first requirement and the matching resume facts chosen, the boxes empty. */
function firstAnswers(setup: CoverLetterSetup): CoverLetterAnswers {
  return { ...EMPTY_ANSWERS, need: setup.requirements[0] ?? null, drawOn: setup.drawOn.suggested }
}

/** Saved answers, with the suggestions where nothing was chosen. */
function withDefaults(answers: CoverLetterAnswers, setup: CoverLetterSetup): CoverLetterAnswers {
  return {
    ...answers,
    need: answers.need ?? setup.requirements[0] ?? null,
    drawOn: answers.drawOn ?? setup.drawOn.suggested,
  }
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
