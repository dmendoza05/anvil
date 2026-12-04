import { useEffect, useMemo, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck, IconChevronDown } from "@tabler/icons-react"

import { AboutYouFields, EMPTY_ABOUT_YOU } from "~/components/about-you-form"
import { Button } from "~/components/ui/button"
import { EMPTY_ANSWERS, type AboutYou, type CoverLetter, type CoverLetterAnswers } from "~/lib/cover-letter"
import { guessApproach } from "~/lib/cover-letter-guess"
import type { Keyword, RankedBullet } from "~/lib/job-match"
import { GenerateLetter } from "./generate-letter"
import { LetterEditor } from "./letter-editor"
import type { Sender } from "./letter-export"
import { ReviewStep } from "./review-step"
import { firstStep, stepsFor, type StepId } from "./steps"
import { BestMatchStep, GapsStep, RecipientStep, WhyCompanyStep } from "./wizard-steps"

/** What the page's loader prepares for the Cover letter tab. */
export type CoverLetterSetup = {
  saved: CoverLetter | null
  aboutYou: AboutYou | null
  /** Resume bullets, most relevant to the posting first. */
  candidates: RankedBullet[]
  /** The posting's keywords the resume is missing, most important first. */
  missing: Keyword[]
  matchScore: number | null
  jobDescription: string
  /** An agent run writing this letter right now, if any. */
  agentJobId: string | null
  /** Your name and contact details, for the exported letter's header. */
  sender: Sender
}

type SaveResult = { intent: string; error: string | null }

/**
 * The Cover letter tab: a short wizard (one question per screen, answers saved
 * as you go) that ends in a review, then the letter. Shows the letter when one
 * is saved, with a way back into the answers.
 */
export function CoverLetterTab({
  applicationId,
  company,
  setup,
}: {
  applicationId: number
  company: string
  setup: CoverLetterSetup
}) {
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

  const index = steps.findIndex((s) => s.id === step)
  const current = steps[index]
  const approach = useMemo(
    () => guessApproach(setup.jobDescription, answers, setup.matchScore),
    [setup.jobDescription, answers, setup.matchScore],
  )
  const blocked = current.required && current.id === "why-company" && !answers.whyCompany?.trim()

  const change = (patch: Partial<CoverLetterAnswers>) => setAnswers((a) => ({ ...a, ...patch }))

  function save() {
    if (step === "about-you") {
      aboutFetcher.submit({ intent: "about-you", aboutYou: JSON.stringify(about) }, { method: "post", action: applicationPath })
    }
    return answersFetcher.submit(
      { intent: "cover-letter-answers", answers: JSON.stringify(clean(answers)) },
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

  // Start over deleted the letter and the answers: start the wizard afresh.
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
        saved={{ ...setup.saved, letter: setup.saved.letter }}
        company={company}
        sender={setup.sender}
        applicationPath={applicationPath}
        onChangeAnswers={() => {
          setStep("review")
          setFurthest(steps.length - 1)
          setShowLetter(false)
        }}
      />
    )
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[13rem_minmax(0,42rem)]">
      <nav aria-label="Cover letter steps" className="flex min-w-0 flex-col gap-3">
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
                  {s.label}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="hidden px-2 text-xs text-muted-foreground lg:block">
          About {steps.length > 5 ? 2 : 1} minute{steps.length > 5 ? "s" : ""}. Your answers save as you go.
        </p>
      </nav>

      <section aria-labelledby="cover-letter-step" className="flex flex-col gap-6 rounded-xl border p-5 sm:p-6">
        <header className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground tabular-nums">
            Step {index + 1} of {steps.length}
            {current.required || step === "review" ? "" : " · optional"}
          </p>
          <h2 id="cover-letter-step" className="text-lg font-semibold">
            {current.title}
          </h2>
          <WhyWeAsk text={current.why} />
        </header>

        {step === "about-you" && <AboutYouFields value={about} onChange={setAbout} />}
        {step === "why-company" && <WhyCompanyStep answers={answers} onChange={change} company={company} />}
        {step === "best-match" && <BestMatchStep answers={answers} onChange={change} candidates={setup.candidates} />}
        {step === "gaps" && <GapsStep answers={answers} onChange={change} missing={setup.missing} />}
        {step === "recipient" && <RecipientStep answers={answers} onChange={change} />}
        {step === "review" && (
          <>
            <ReviewStep
              answers={answers}
              onChange={change}
              approach={approach}
              aboutYou={setup.aboutYou}
              applicationPath={applicationPath}
              goTo={goTo}
            />
            <GenerateLetter
              applicationId={applicationId}
              applicationPath={applicationPath}
              answersJson={JSON.stringify(clean(answers))}
              ready={Boolean(answers.whyCompany?.trim())}
              hasLetter={Boolean(setup.saved?.letter)}
              activeJobId={setup.agentJobId}
              saveAnswers={save}
            />
          </>
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t pt-4">
          {index > 0 && (
            <Button variant="ghost" onClick={() => goTo(steps[index - 1].id)}>
              Back
            </Button>
          )}
          {step === "review" ? (
            <Button variant="outline" onClick={save}>
              Save answers
            </Button>
          ) : (
            <Button className="ms-auto" disabled={blocked} onClick={() => goTo(steps[index + 1].id)}>
              {step === "about-you" && aboutIsEmpty(about) ? "Skip for now" : "Continue"}
            </Button>
          )}
          {setup.saved?.letter && (
            <Button variant="ghost" className={step === "review" ? "ms-auto" : ""} onClick={() => setShowLetter(true)}>
              Back to your letter
            </Button>
          )}
          {saveError && (
            <p role="alert" className="w-full text-sm text-destructive">
              Couldn't save your answers: {saveError}
            </p>
          )}
        </footer>
      </section>
    </div>
  )
}

/** A fresh start: the two most relevant bullets picked. */
function firstAnswers(setup: CoverLetterSetup): CoverLetterAnswers {
  return { ...EMPTY_ANSWERS, strengths: setup.candidates.slice(0, 2).map((c) => c.text) }
}

/** What the server accepts: a referral needs a name. */
function clean(answers: CoverLetterAnswers): CoverLetterAnswers {
  return { ...answers, referral: answers.referral?.name.trim() ? answers.referral : null }
}

function aboutIsEmpty(about: AboutYou): boolean {
  return Object.values(about.voice).every((v) => v === null) && about.whyNow.length === 0 && !about.whyNowNote && !about.story
}

function WhyWeAsk({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="text-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
      >
        Why we ask
        <IconChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <p className="mt-1.5 max-w-prose text-muted-foreground">{text}</p>}
    </div>
  )
}
