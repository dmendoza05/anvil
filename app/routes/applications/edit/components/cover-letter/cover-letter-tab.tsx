import { useEffect, useMemo, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck } from "@tabler/icons-react"

import { AboutYouFields, EMPTY_ABOUT_YOU } from "~/components/about-you-form"
import { Button } from "~/components/ui/button"
import { EMPTY_ANSWERS, type AboutYou, type CoverLetter, type CoverLetterAnswers } from "~/lib/cover-letter"
import type { CoverLetterHints } from "~/lib/cover-letter-hints"
import type { Profile } from "~/lib/db/profile.server"
import { useT } from "~/lib/i18n"
import type { RankedBullet } from "~/lib/job-match"
import { GenerateLetter } from "./generate-letter"
import { LetterEditor } from "./letter-editor"
import type { Sender } from "./letter-export"
import { LetterOutline } from "./letter-outline"
import { SuggestionsRun } from "./suggestions-run"
import { firstStep, proofAnswered, stepsFor, whyAnswered, type StepId } from "./steps"
import { BringStep, GapsStep, ProofStep, WhyStep, WordsStep } from "./wizard-steps"

/** What the page's loader prepares for the Cover letter tab. */
export type CoverLetterSetup = {
  saved: CoverLetter | null
  aboutYou: AboutYou | null
  /** Resume bullets for "Your proof", best evidence first. */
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
}: {
  applicationId: number
  company: string
  role: string
  setup: CoverLetterSetup
}) {
  const t = useT()
  const applicationPath = `/applications/${applicationId}/edit`
  const [answers, setAnswers] = useState<CoverLetterAnswers>(() => setup.saved?.answers ?? firstAnswers(setup))
  const [about, setAbout] = useState<AboutYou>(setup.aboutYou ?? EMPTY_ABOUT_YOU)
  // Fixed for this visit: About you stays in the list once it's been answered here.
  const [steps] = useState(() => stepsFor(setup.aboutYou !== null))
  const [step, setStep] = useState<StepId>(() => firstStep(setup.aboutYou, answers))
  const [furthest, setFurthest] = useState(() => steps.findIndex((s) => s.id === step))
  const [showLetter, setShowLetter] = useState(Boolean(setup.saved?.letter))

  const answersFetcher = useFetcher<SaveResult>({ key: `cover-letter-answers-${applicationId}` })
  const aboutFetcher = useFetcher<SaveResult>({ key: `about-you-${applicationId}` })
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

  const checkContext = useMemo(
    () => ({
      company,
      role,
      posting: setup.jobDescription,
      resume: setup.resume,
      voice: (setup.saved?.aboutYou ?? setup.aboutYou)?.voice ?? null,
    }),
    [company, role, setup.jobDescription, setup.resume, setup.saved?.aboutYou, setup.aboutYou],
  )

  const labels = useMemo(
    () => new Map((setup.hints?.bulletLabels ?? []).map((l) => [l.bullet, l.label])),
    [setup.hints],
  )
  const bulletLabel = (bullet: string) => labels.get(bullet) ?? bullet

  const index = steps.findIndex((s) => s.id === step)
  const current = steps[index]
  const last = index === steps.length - 1
  const ready = whyAnswered(answers) && proofAnswered(answers)

  const change = (patch: Partial<CoverLetterAnswers>) => setAnswers((a) => ({ ...a, ...patch }))

  function save() {
    if (step === "about-you") {
      aboutFetcher.submit({ intent: "about-you", aboutYou: JSON.stringify(about) }, { method: "post", action: applicationPath })
    }
    return answersFetcher.submit(
      { intent: "cover-letter-answers", answers: JSON.stringify(answers) },
      { method: "post", action: applicationPath },
    )
  }

  function goTo(next: StepId) {
    save()
    const i = steps.findIndex((s) => s.id === next)
    setStep(next)
    setFurthest((f) => Math.max(f, i))
    window.scrollTo?.({ top: 0 })
  }

  // Start over deleted the letter and the answers: start afresh.
  const hadSaved = useRef(setup.saved !== null)
  useEffect(() => {
    if (setup.saved === null && hadSaved.current) {
      const fresh = firstAnswers(setup)
      setAnswers(fresh)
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
        onChangeAnswers={() => {
          setStep(steps[steps.length - 1].id)
          setFurthest(steps.length - 1)
          setShowLetter(false)
        }}
      />
    )
  }

  const nextStep = steps[index + 1]
  const skipping = step === "about-you" && aboutIsEmpty(about)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[12rem_minmax(0,1fr)] 2xl:grid-cols-[12rem_minmax(0,42rem)_20rem]">
      <nav aria-label={t("coverLetter.stepsLabel")} className="flex min-w-0 flex-col gap-3">
        <ol className="flex gap-1 overflow-x-auto lg:flex-col">
          {steps.map((s, i) => {
            const done = i < furthest
            const reachable = i <= furthest
            return (
              <li key={s.id} className="shrink-0">
                <button
                  type="button"
                  disabled={!reachable}
                  aria-current={s.id === step ? "step" : undefined}
                  onClick={() => goTo(s.id)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted disabled:pointer-events-none disabled:opacity-50 aria-[current=step]:bg-muted aria-[current=step]:font-medium"
                >
                  <span
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums ${
                      done ? "border-primary bg-primary text-primary-foreground" : ""
                    }`}
                    aria-hidden
                  >
                    {done ? <IconCheck className="size-3" /> : i + 1}
                  </span>
                  {t(s.label)}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="hidden px-2 text-xs text-muted-foreground lg:block">{t("coverLetter.intro")}</p>
      </nav>

      <section aria-labelledby="cover-letter-step" className="flex min-w-0 flex-col gap-6 rounded-xl border p-5 sm:p-6">
        <header className="flex flex-col gap-1">
          <p className="text-xs text-muted-foreground tabular-nums">
            {t("coverLetter.stepOf", { n: index + 1, total: steps.length })} ·{" "}
            {t(current.required ? "coverLetter.required" : "coverLetter.optional")}
          </p>
          <h2 id="cover-letter-step" className="text-lg font-semibold">
            {t(current.label)}
          </h2>
          {/* Mounted on every step, so a run keeps being followed; it shows only where there are chips. */}
          <div className={step === "about-you" || step === "words" ? "hidden" : "mt-1"}>
            <SuggestionsRun applicationId={applicationId} hints={setup.hints} runningJobId={setup.hintsJobId} />
          </div>
        </header>

        {step === "about-you" && <AboutYouFields value={about} onChange={setAbout} />}
        {step === "why" && (
          <WhyStep answers={answers} onChange={change} company={company} duties={setup.hints?.duties ?? []} />
        )}
        {step === "proof" && (
          <ProofStep answers={answers} onChange={change} candidates={setup.candidates} labels={labels} />
        )}
        {step === "bring" && (
          <BringStep answers={answers} onChange={change} careerChange={setup.hints?.careerChange ?? null} />
        )}
        {step === "gaps" && (
          <GapsStep answers={answers} onChange={change} gaps={setup.hints?.gaps ?? []} onsite={setup.onsite} />
        )}
        {step === "words" && <WordsStep answers={answers} onChange={change} />}

        {last && (
          <GenerateLetter
            applicationId={applicationId}
            applicationPath={applicationPath}
            answersJson={JSON.stringify(answers)}
            ready={ready}
            hasLetter={Boolean(setup.saved?.letter)}
            activeJobId={setup.agentJobId}
            saveAnswers={save}
          />
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t pt-4">
          {index > 0 && (
            <Button variant="ghost" onClick={() => goTo(steps[index - 1].id)}>
              {t("coverLetter.back")}
            </Button>
          )}
          {setup.saved?.letter && (
            <Button variant="ghost" onClick={() => setShowLetter(true)}>
              {t("coverLetter.backToLetter")}
            </Button>
          )}
          {nextStep && (
            <Button className="ms-auto" onClick={() => goTo(nextStep.id)}>
              {skipping ? t("coverLetter.skipForNow") : t("coverLetter.next", { step: t(nextStep.label) })}
            </Button>
          )}
          {saveError && (
            <p role="alert" className="w-full text-sm text-destructive">
              {t("coverLetter.saveError", { error: saveError })}
            </p>
          )}
        </footer>
      </section>

      <div className="lg:col-start-2 2xl:col-start-auto 2xl:sticky 2xl:top-0">
        <LetterOutline
          answers={answers}
          aboutYou={step === "about-you" ? about : setup.aboutYou}
          active={current.feeds}
          name={setup.sender.name}
          bulletLabel={bulletLabel}
        />
      </div>
    </div>
  )
}

/** A fresh start: the best evidence picked, the first two to lead. */
function firstAnswers(setup: CoverLetterSetup): CoverLetterAnswers {
  return { ...EMPTY_ANSWERS, proof: setup.candidates.slice(0, 2).map((c) => ({ bullet: c.text })) }
}

function aboutIsEmpty(about: AboutYou): boolean {
  return Object.values(about.voice).every((v) => v === null) && about.whyNow.length === 0 && !about.whyNowNote && !about.story
}
