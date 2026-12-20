import { useMemo } from "react"
import { data, Form, Link, redirect, useSearchParams } from "react-router"
import type { Route } from "./+types/route"
import {
  IconAlertTriangle,
  IconArchive,
  IconArrowsDiff,
  IconChartBar,
  IconCircleCheck,
  IconInfoCircle,
  IconPalette,
  IconPencil,
} from "@tabler/icons-react"

import { ApplicationForm } from "~/components/application-form"
import { AppShell } from "~/components/app-shell/app-shell"
import { friendlyProfileError } from "~/components/profile-editor"
import { DiffLegend, ResumePreview } from "~/components/resume-preview/resume-preview"
import { DownloadPdfButton, ResumePreviewPanel } from "~/components/resume-preview/resume-preview-panel"
import { TailoredResume } from "~/routes/applications/edit/components/tailored-resume"
import { ResumeStyle, useResumeTemplate } from "~/routes/applications/edit/components/resume-style"
import {
  ApplicationHistory,
  type HistoryEntry,
  type HistorySummary,
} from "~/routes/applications/edit/components/application-history"
import { ResumeFindingsBanner } from "~/routes/resume/components/resume-findings"
import { CollapsiblePane } from "~/components/collapsible-pane"
import { JobMatchComparison } from "~/routes/applications/components/job-match"
import { KeywordMatchCard } from "~/routes/applications/edit/components/tailor-panels"
import { CoverLetterTab } from "~/routes/applications/edit/components/cover-letter/cover-letter-tab"
import { ApplicationActions } from "~/routes/applications/edit/components/application-actions"
import { Button } from "~/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { findRevisionJob, findRunningJob, isLocalUser } from "~/lib/agents/jobs.server"
import {
  clearTailoredResume,
  deleteApplication,
  getAboutYou,
  baseDraftView,
  getBaseLetter,
  listRatedSkills,
  saveSkillNote,
  getCoverLetterHints,
  getApplication,
  getProfile,
  saveAboutYou,
  saveCoverLetterAnswers,
  saveGeneratedCoverLetter,
  saveCoverLetterText,
  clearCoverLetter,
  saveTailoredResume,
  setApplicationArchived,
  setApplicationStatus,
  updateApplication,
  ValidationError,
  getTimeZone,
  listApplicationHistory,
  newSectionId,
  setResumeTemplate,
} from "~/lib/db/index.server"
import type { Profile } from "~/lib/db/profile.server"
import { STATUS_LABELS } from "~/lib/application-status"
import { formatDate, localDayKey } from "~/lib/format-date"
import { checkResume } from "~/lib/resume-check"
import { RESUME_TEMPLATE_INFO } from "~/lib/resume-templates"
import { MAX_CUSTOM_SECTIONS, MAX_SECTION_TITLE } from "~/lib/resume-limits"
import { matchJob, prioritizeForJob } from "~/lib/job-match"
import { jobPostingText } from "~/lib/job-posting"
import { baseDraftState } from "~/lib/cover-letter"
import { guessApproach } from "~/lib/cover-letter-guess"
import { asksOnsite, degreeGaps, postingRequirements } from "~/lib/cover-letter-hints"
import { draftCoverLetter } from "~/lib/cover-letter-template"
import { baseLetterForJob, drawOnFor } from "~/lib/cover-letter-draw-on"

/**
 * One page per job application: its tailored resume (with a live preview and a
 * before/after comparison against the resume), its cover letter and its job
 * details.
 * /applications/:id/resume redirects here.
 */

const TABS = ["details", "resume", "style", "insights", "compare", "cover-letter", "history"] as const
type Tab = (typeof TABS)[number]

function parseId(id: string): number {
  const n = Number(id)
  if (!Number.isInteger(n) || n <= 0) throw data("Not found", { status: 404 })
  return n
}

export function meta({ loaderData }: Route.MetaArgs) {
  const app = loaderData?.application
  return [{ title: `${app ? `${app.role} at ${app.company}` : "Application"} · Anvil` }]
}

/** Ratings and explanations from the Skills page, by lowercase skill name. */
function skillNotesByName() {
  return Object.fromEntries(
    listRatedSkills().flatMap((g) =>
      g.items.map((s) => [s.name.toLowerCase(), { rating: s.rating, explanation: s.explanation }] as const),
    ),
  )
}

/** Days from one "YYYY-MM-DD" to another. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

/** "Dec 5, 2026, 3:42 PM" for a recorded moment; just the day for one worked out from a date. */
function formatWhen(at: string, timeZone: string) {
  if (at.length === 10) return formatDate(`${at}T00:00:00Z`, "UTC")
  return new Date(at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  })
}

/** The History tab's timeline and its summary of key dates. */
function historyFor(app: NonNullable<ReturnType<typeof getApplication>>): {
  history: HistoryEntry[]
  historySummary: HistorySummary
} {
  const timeZone = getTimeZone()
  const day = (key: string | null) => (key ? formatDate(`${key}T00:00:00Z`, "UTC") : null)
  const today = localDayKey(new Date(), timeZone)
  return {
    history: listApplicationHistory(app.id).map((event) => ({ ...event, when: formatWhen(event.at, timeZone) })),
    historySummary: {
      added: formatDate(app.createdAt, timeZone),
      sent: day(app.submittedOn),
      heardBack: day(app.respondedOn),
      daysToResponse: app.respondedOn ? daysBetween(app.submittedOn ?? app.startedOn, app.respondedOn) : null,
      daysWaiting:
        app.status === "pending" && app.submittedOn && !app.respondedOn ? daysBetween(app.submittedOn, today) : null,
    },
  }
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const app = getApplication(parseId(params.id))
  if (!app) throw data("Not found", { status: 404 })
  const { resume, coverLetter, ...application } = app
  const posting = jobPostingText(app)
  const profile = getProfile()
  const claudeAvailable = isLocalUser(request)
  // The cover letter works from the tailored resume when there is one.
  const letterResume = resume ?? profile
  const aboutYou = getAboutYou()
  const base = getBaseLetter()
  const skillNotes = skillNotesByName()
  // The saved tailored resume, or a fresh draft: the resume with what the posting asks for moved to the front.
  const tailored = profile && posting ? (resume ?? prioritizeForJob(profile, posting)) : null

  return {
    application,
    ...historyFor(app),
    added: formatDate(app.createdAt, getTimeZone()),
    updated: formatDate(app.updatedAt, getTimeZone()),
    archived: app.archivedAt ? formatDate(app.archivedAt, getTimeZone()) : null,
    hasProfile: Boolean(profile),
    tailoring:
      profile && posting
        ? {
            jobDescription: posting,
            initial: tailored!,
            saved: Boolean(resume),
            /** The resume check on the tailored copy, for its banner and each section's alert. */
            findings: checkResume(tailored!),
            masterScore: matchJob(profile, posting)?.score ?? null,
            /** For the before/after comparison. */
            master: profile,
          }
        : null,
    coverLetter:
      letterResume && posting
        ? {
            saved: coverLetter,
            aboutYou,
            baseLetter: base && letterResume && baseLetterForJob(base, app, letterResume, posting),
            /** Whether the base letter is drafted and up to date; null: no achievements yet. */
            baseDraft: base?.stories.length ? baseDraftState(baseDraftView(base, aboutYou)) : null,
            drawOn: drawOnFor(letterResume, posting, skillNotes),
            /** Ratings and explanations from the Skills page, by lowercase skill name. */
            skillNotes,
            /** Required degrees the resume's education doesn't show: gaps to address. */
            degreeGaps: degreeGaps(posting, letterResume),
            /** Chips for the questions: the agent's if it saved some for this posting, else rule-based. */
            hints: getCoverLetterHints(app.id),
            onsite: asksOnsite(posting),
            requirements: postingRequirements(posting),
            /** For the letter check: phrases copied from the posting or the resume. */
            jobDescription: posting,
            resume: letterResume,
            /** An agent already writing this letter (another tab, or before a reload). */
            sender: {
              name: letterResume.name,
              location: letterResume.location,
              email: letterResume.email,
              website: letterResume.website,
              linkedin: letterResume.linkedin,
              github: letterResume.github,
            },
            agentJobId: claudeAvailable
              ? (findRunningJob({ kind: "cover-letter", applicationId: app.id })?.id ?? null)
              : null,
            /** A suggestions run already going for this application. */
            hintsJobId: claudeAvailable
              ? (findRunningJob({ kind: "cover-letter-hints", applicationId: app.id })?.id ?? null)
              : null,
            /** A paragraph rewrite already going (the editor's ask fixes). */
            reviseJobId: claudeAvailable ? (findRevisionJob(app.id)?.id ?? null) : null,
          }
        : null,
    /** What to preview without a job description: the saved tailored resume, or the master. */
    fallbackPreview: resume ?? profile,
  }
}

type ActionResult = { saved?: "resume" | "details"; error?: string; errorFor?: "resume" | "details" }

export async function action({ params, request }: Route.ActionArgs) {
  const id = parseId(params.id)
  const form = await request.formData()

  switch (form.get("intent")) {
    case "reset":
      clearTailoredResume(id)
      return redirect(`/applications/${id}/edit`)
    // The Actions menu: no redirect, so the page stays on the tab it was on.
    case "archive":
    case "unarchive":
      setApplicationArchived(id, form.get("intent") === "archive")
      return { intent: "archive", error: null }
    // Picking a status in the Actions menu also brings an archived application back.
    case "status":
      try {
        setApplicationStatus(id, form.get("status"))
        setApplicationArchived(id, false)
        return { intent: "status", error: null }
      } catch (error) {
        if (error instanceof ValidationError) return data({ intent: "status", error: error.message }, { status: 400 })
        throw error
      }
    case "delete":
      deleteApplication(id)
      return redirect("/applications")
    // The Style sub-tab's template, for this application's resume only.
    case "set-template":
      try {
        setResumeTemplate(id, form.get("template"))
        return { intent: "set-template", error: null }
      } catch (error) {
        if (error instanceof ValidationError) return data({ intent: "set-template", error: error.message }, { status: 400 })
        throw error
      }
    // The resume check runs again on the reload after any action.
    case "diagnose":
      return { intent: "diagnose", error: null }
    // The Resume tab's sections, on the tailored copy (the Resume page has the same on the user's resume).
    case "add-section":
    case "hide-section":
    case "show-section": {
      const intent = form.get("intent") as string
      try {
        editTailoredResume(id, (resume) => {
          if (intent === "add-section") addTailoredSection(resume, form.get("title"))
          else setTailoredSectionHidden(resume, form.get("section"), intent === "hide-section")
        })
        return { intent, error: null }
      } catch (error) {
        if (error instanceof ValidationError) return data({ intent, error: error.message }, { status: 400 })
        throw error
      }
    }
    // The cover-letter wizard saves through fetchers: each returns its own result.
    case "cover-letter-answers":
    case "cover-letter-template":
    case "cover-letter-text":
    case "cover-letter-clear":
    case "cover-letter-skill-note":
    case "about-you": {
      const intent = form.get("intent") as string
      try {
        if (intent === "cover-letter-skill-note") {
          // How they've used a skill picked for the letter: saved to the Skills page.
          saveSkillNote({ kind: "skill", name: form.get("name"), explanation: form.get("explanation") })
          return { intent, error: null }
        }
        if (intent === "about-you") {
          saveAboutYou(JSON.parse(String(form.get("aboutYou") ?? "{}")))
          return { intent, error: null }
        }
        if (intent === "cover-letter-text") {
          if (!saveCoverLetterText(id, String(form.get("letter") ?? ""))) throw data("Not found", { status: 404 })
          return { intent, error: null }
        }
        if (intent === "cover-letter-clear") {
          clearCoverLetter(id)
          return { intent, error: null }
        }
        const saved = saveCoverLetterAnswers(id, JSON.parse(String(form.get("answers") ?? "{}")))
        if (!saved) throw data("Not found", { status: 404 })
        if (intent === "cover-letter-template") {
          // Without AI: the answers and resume facts in the skill's structure, gaps left as [placeholders].
          const app = getApplication(id)!
          const profile = app.resume ?? getProfile()
          const posting = jobPostingText(app)
          if (!profile || !posting) throw new ValidationError("Add your profile and the job description first.")
          const score = matchJob(profile, posting)?.score ?? null
          const base = getBaseLetter()
          saveGeneratedCoverLetter(
            id,
            draftCoverLetter({
              profile,
              company: app.company,
              role: app.role,
              answers: saved.answers,
              base: base && baseLetterForJob(base, app, profile, posting),
              skillNotes: skillNotesByName(),
              approach: guessApproach(posting, saved.answers, score, profile),
            }),
          )
        }
        return { intent, error: null }
      } catch (error) {
        if (error instanceof ValidationError || error instanceof SyntaxError) {
          return data({ intent, error: error.message }, { status: 400 })
        }
        throw error
      }
    }
  }

  // The resume editor posts the whole resume as "profile"; the details form posts the fields.
  const forResume = form.has("profile")
  try {
    const found = forResume
      ? saveTailoredResume(id, JSON.parse(String(form.get("profile"))))
      : updateApplication(id, Object.fromEntries(form))
    if (!found) throw data("Not found", { status: 404 })
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data<ActionResult>(
        forResume
          ? { error: friendlyProfileError(error.message), errorFor: "resume" }
          : { error: error.message, errorFor: "details" },
        { status: 400 },
      )
    }
    throw error
  }
  return { saved: forResume ? "resume" : "details" } satisfies ActionResult
}

/**
 * Changes the application's tailored resume and saves it. Without a saved one yet, it starts from
 * the draft the Resume tab shows.
 */
function editTailoredResume(id: number, change: (resume: Profile) => void) {
  const app = getApplication(id)
  if (!app) throw data("Not found", { status: 404 })
  const profile = getProfile()
  const posting = jobPostingText(app)
  const resume = app.resume ?? (profile && posting ? prioritizeForJob(profile, posting) : null)
  if (!resume) throw new ValidationError("Add your profile and the job description first.")
  const next = structuredClone(resume)
  change(next)
  saveTailoredResume(id, next)
}

/** Adds an empty section of the user's own, or brings Projects back when it was removed. */
function addTailoredSection(resume: Profile, title: FormDataEntryValue | null) {
  const name = typeof title === "string" ? title.trim().replace(/\s+/g, " ") : ""
  if (!name) throw new ValidationError("Give the section a name.")
  if (name.length > MAX_SECTION_TITLE) throw new ValidationError(`Keep the name under ${MAX_SECTION_TITLE} characters.`)
  if (name.toLowerCase() === "projects" && resume.projectsSection === "removed") {
    delete resume.projectsSection
    return
  }
  const sections = (resume.customSections ??= [])
  if (sections.length >= MAX_CUSTOM_SECTIONS) {
    throw new ValidationError(`You can add at most ${MAX_CUSTOM_SECTIONS} sections of your own.`)
  }
  if (sections.some((s) => s.title.toLowerCase() === name.toLowerCase())) {
    throw new ValidationError(`There's already a section called ${name}.`)
  }
  sections.push({ id: newSectionId(name, sections.map((s) => s.id)), title: name, entries: [] })
}

/** Hides a section (Projects or one of the user's own) or shows it again. Hiding an empty one removes it. */
function setTailoredSectionHidden(resume: Profile, section: FormDataEntryValue | null, hidden: boolean) {
  if (section === "projects") {
    if (!hidden) delete resume.projectsSection
    else resume.projectsSection = resume.projects.length ? "hidden" : "removed"
    return
  }
  const sections = resume.customSections ?? []
  const found = sections.find((s) => s.id === section)
  if (!found) throw new ValidationError("That section isn't there any more. Reload the page and try again.")
  if (hidden && found.entries.length === 0) resume.customSections = sections.filter((s) => s !== found)
  else if (hidden) found.hidden = true
  else delete found.hidden
}

export default function ApplicationPage({ loaderData, actionData }: Route.ComponentProps) {
  const { application, added, updated, archived, tailoring, coverLetter, fallbackPreview, hasProfile, history, historySummary } =
    loaderData
  const result = actionData as ActionResult | undefined
  const [searchParams, setSearchParams] = useSearchParams()

  const asked = searchParams.get("tab") as Tab | null
  const tab: Tab =
    asked &&
    TABS.includes(asked) &&
    (tailoring || asked === "details" || asked === "history") &&
    (coverLetter || asked !== "cover-letter") &&
    // Before and after only once the resume has been tailored: until then there's nothing to compare.
    (tailoring?.saved || asked !== "compare")
      ? asked
      : tailoring
        ? "resume"
        : "details"
  const setTab = (next: Tab) =>
    setSearchParams(
      (params) => {
        params.set("tab", next)
        return params
      },
      { replace: true, preventScrollReset: true },
    )
  // The main nav groups Style, Insights and "Before and after" under Resume, as its sub-tabs.
  const isResumeSubTab = tab === "style" || tab === "insights" || tab === "compare"
  const resumeSubTab = isResumeSubTab ? tab : "resume"
  const mainTab = isResumeSubTab ? "resume" : tab
  // The look every preview and PDF on the page uses, switching as soon as one is picked.
  const { template } = useResumeTemplate(application.resumeTemplate)

  // The tailored resume as saved (each change on the Resume tab saves it), for the previews and the keyword score.
  const resume = tailoring?.initial ?? null
  const match = useMemo(
    () => (tailoring && resume ? matchJob(resume, tailoring.jobDescription) : null),
    [resume, tailoring],
  )
  const masterMatch = useMemo(
    () => (tailoring ? matchJob(tailoring.master, tailoring.jobDescription) : null),
    [tailoring],
  )
  const preview = resume ?? fallbackPreview

  return (
    <AppShell crumbs={[{ label: "Job Applications", to: "/applications" }, { label: application.company }]}>
      {/*
        On wide screens the workspace is exactly the visible height (100cqh): scrolled
        into view, the tabs sit at the top and each column scrolls on its own below
        them. Narrower, everything flows and the tabs stick to the top.
      */}
      <Tabs value={mainTab} onValueChange={(v) => setTab(v as Tab)} className="gap-3 xl:h-[100cqh] xl:min-h-0">
        {/* Narrow screens: a full-width band, its shadow covering the scroll area's top padding. */}
        <div className="sticky top-0 z-10 -mx-(--shell-pad) flex shrink-0 items-center justify-between gap-2 bg-background px-(--shell-pad) pb-2 shadow-[0_calc(-1*var(--shell-pad))_0_0_var(--background)] xl:static xl:m-0 xl:p-0 xl:shadow-none">
          <TabsList className="max-w-full overflow-x-auto overflow-y-hidden">
            <TabsTrigger value="details">Job details</TabsTrigger>
            <TabsTrigger value="resume">
              Resume
              {tailoring?.saved && (
                <>
                  <IconCircleCheck className="text-emerald-600 dark:text-emerald-500" aria-hidden />
                  <span className="sr-only">(tailored)</span>
                </>
              )}
            </TabsTrigger>
            <TabsTrigger value="cover-letter" disabled={!coverLetter}>
              Cover letter
            </TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <ApplicationActions
            role={application.role}
            company={application.company}
            status={application.status}
            archived={archived !== null}
          />
        </div>

        {/* The title and the application's details show on the Job details tab only; the other tabs keep a hidden title for screen readers. */}
        {tab === "details" ? (
          <header className="flex shrink-0 flex-col gap-1">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <h1 className="text-2xl font-semibold">
                {application.role} <span className="font-normal text-muted-foreground">at {application.company}</span>
              </h1>
            </div>
            <p className="text-sm text-muted-foreground">
              <span>{STATUS_LABELS[application.status]}</span> · Added {added}
              {updated !== added && ` · last changed ${updated}`}. The tailored resume is saved to this application only;
              your resume stays as it is.
            </p>
            {archived && (
              <p className="flex items-center gap-1.5 text-sm text-amber-700 dark:text-amber-400">
                <IconArchive className="size-4" aria-hidden />
                Archived {archived}: it's hidden from your lists and dashboard until you unarchive it.
              </p>
            )}
          </header>
        ) : (
          <h1 className="sr-only">
            {application.role} at {application.company}
          </h1>
        )}
        {/* Feedback on the save just made, whichever tab it came from. */}
        {result?.saved && (
          <p role="status" className="shrink-0 flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
            <IconCircleCheck className="size-4" aria-hidden />
            {result.saved === "resume" ? "Tailored resume saved." : "Job details saved."}
          </p>
        )}

        {/*
          Resume and details stay mounted, so unsaved edits survive switching tabs. Resume
          has its own sub-tabs: the editor, and the before-and-after comparison.
        */}
        <TabsContent value="resume" keepMounted className="flex flex-col xl:min-h-0">
          {tailoring && resume ? (
            <Tabs
              value={resumeSubTab}
              onValueChange={(v) => setTab(v as Tab)}
              className="flex-1 gap-3 xl:min-h-0"
            >
              {/* A band with a rule under it, so the sub-tabs read as their own row of navigation. */}
              <div className="shrink-0 border-b">
                <TabsList
                  variant="line"
                  className="max-w-full gap-4 overflow-x-auto overflow-y-hidden group-data-horizontal/tabs:h-10"
                >
                  <TabsTrigger value="resume" className="px-1">
                    <IconPencil aria-hidden />
                    Edit
                  </TabsTrigger>
                  <TabsTrigger value="style" className="px-1">
                    <IconPalette aria-hidden />
                    Style
                  </TabsTrigger>
                  <TabsTrigger value="insights" className="px-1">
                    <IconChartBar aria-hidden />
                    Insights
                  </TabsTrigger>
                  {tailoring.saved && (
                    <TabsTrigger value="compare" className="px-1">
                      <IconArrowsDiff aria-hidden />
                      <span className="sm:hidden">Compare</span>
                      <span className="hidden sm:inline">Before and after</span>
                    </TabsTrigger>
                  )}
                </TabsList>
              </div>

              {/* Whether this resume has been tailored for the job yet, on every Resume sub-tab. */}
              {tailoring.saved ? (
                <p role="status" className="flex shrink-0 items-start gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                  <IconCircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    Tailored for {application.company}. Saved to this application only; your resume stays as it is.
                  </span>
                </p>
              ) : (
                <p role="status" className="flex shrink-0 items-start gap-1.5 text-sm text-muted-foreground">
                  <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    Not tailored yet: this draft is your resume with what the posting asks for moved to the top. Edit
                    it to save a version for {application.company}.
                  </span>
                </p>
              )}

              <TabsContent value="resume" keepMounted className="flex flex-col gap-3 xl:min-h-0">
                {tailoring.saved && (
                  <div className="shrink-0">
                    <Form
                      method="post"
                      onSubmit={(e) => {
                        if (!confirm("Discard this tailored resume and start again from your resume?"))
                          e.preventDefault()
                      }}
                    >
                      <input type="hidden" name="intent" value="reset" />
                      <Button type="submit" variant="ghost" size="sm">
                        Start over from your resume
                      </Button>
                    </Form>
                  </div>
                )}
                <div className="xl:min-h-0 xl:flex-1">
                  <TailoredResume
                    applicationId={application.id}
                    company={application.company}
                    resume={resume}
                    findings={tailoring.findings}
                    template={template}
                  />
                </div>
              </TabsContent>

              {/* The template the resume prints in. Not kept mounted: it holds nothing unsaved. */}
              <TabsContent value="style" className="xl:min-h-0">
                <ResumeStyle resume={resume} company={application.company} savedTemplate={application.resumeTemplate} />
              </TabsContent>

              {/* How the tailored resume scores: its keyword match and what the resume check found. Stays mounted so an open "Fix with AI" chat survives switching. */}
              <TabsContent value="insights" keepMounted className="xl:min-h-0">
                {/* Like the Edit sub-tab: the insights in one column, the PDF preview beside them; each scrolls on its own. */}
                <div className="grid grid-cols-1 items-start gap-8 xl:h-full xl:grid-cols-2">
                  <div className="flex flex-col gap-4 xl:h-full xl:overflow-y-auto xl:pr-3">
                    <KeywordMatchCard match={match} masterScore={tailoring.masterScore} saved={tailoring.saved} />
                    {/* The keyword score assumes the system reads the text in order, which column templates can break. */}
                    {!RESUME_TEMPLATE_INFO[template].atsFriendly && (
                      <p className="flex items-start gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
                        <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-500" aria-hidden />
                        <span>
                          This resume uses the {RESUME_TEMPLATE_INFO[template].label} template, a column layout. Some
                          applicant tracking systems misread columns, so the score above may be better than what they
                          see.{" "}
                          <button type="button" className="underline underline-offset-4" onClick={() => setTab("style")}>
                            Change the template
                          </button>
                        </span>
                      </p>
                    )}
                    {tailoring.findings.length === 0 && (
                      <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                        No issues or recommendations: the resume check found nothing to change.
                      </p>
                    )}
                    <ResumeFindingsBanner
                      findings={tailoring.findings}
                      subject="This tailored resume"
                      chatTitle={`Fix the resume for ${application.company}`}
                      chatMessage={`Help me work through the issues and recommendations Anvil found in my tailored resume for the ${application.role} position at ${application.company} (application ${application.id}). Change only that application's tailored resume, not my resume. Start with the changes that would help most, ask me for anything you need to know, and show me the before and after before you save anything.`}
                    />
                  </div>
                  <ResumePreviewPanel
                    profile={resume}
                    company={application.company}
                    title="Preview"
                    template={template}
                    note={tailoring.saved ? "The tailored resume, as it will print." : "Not tailored for this job yet."}
                    fill
                    collapsible
                  />
                </div>
              </TabsContent>

              {tailoring.saved && (
                <TabsContent value="compare" className="flex flex-col gap-4 xl:min-h-0 xl:overflow-y-auto">
                  {masterMatch && match && <JobMatchComparison before={masterMatch} after={match} />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <DiffLegend />
                    <DownloadPdfButton profile={resume} company={application.company} template={template} />
                  </div>
                  <div className="grid items-start gap-6 xl:grid-cols-2">
                    <CollapsiblePane title="Before: your resume" headingClassName="text-sm">
                      <ResumePreview profile={tailoring.master} compareTo={resume} side="before" template={template} />
                    </CollapsiblePane>
                    <CollapsiblePane title={`After: tailored for ${application.company}`} headingClassName="text-sm">
                      <ResumePreview profile={resume} compareTo={tailoring.master} side="after" template={template} />
                    </CollapsiblePane>
                  </div>
                </TabsContent>
              )}
            </Tabs>
          ) : (
            <div className="flex max-w-3xl flex-col items-start gap-3 rounded-xl border p-6">
              <p className="text-sm text-muted-foreground">
                {!hasProfile
                  ? "Set up your profile first: Anvil tailors your resume to each job."
                  : "Add the job description first: Anvil tailors your resume to it."}
              </p>
              {!hasProfile ? (
                <Button variant="outline" nativeButton={false} render={<Link to="/resume" />}>
                  Set up your profile
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setTab("details")}>
                  Add the job description
                </Button>
              )}
            </div>
          )}
        </TabsContent>

        {/* What happened to the application and when. Not kept mounted: it holds nothing unsaved. */}
        <TabsContent value="history" className="xl:min-h-0">
          <ApplicationHistory entries={history} summary={historySummary} />
        </TabsContent>

        {/* Stays mounted like the others, so the wizard keeps its place and what you're typing. */}
        {coverLetter && (
          <TabsContent value="cover-letter" keepMounted className="xl:min-h-0 xl:overflow-y-auto">
            <CoverLetterTab
              applicationId={application.id}
              company={application.company}
              role={application.role}
              setup={coverLetter}
              active={tab === "cover-letter"}
            />
          </TabsContent>
        )}

        <TabsContent value="details" keepMounted className="xl:min-h-0">
          <div className="grid items-start gap-8 xl:h-full xl:grid-cols-2">
            <CollapsiblePane title="Job details" className="xl:h-full xl:overflow-y-auto xl:pr-3">
              <ApplicationForm
                initial={application}
                submitLabel="Save job details"
                className="max-w-none"
                cancelTo="/applications"
                error={result?.errorFor === "details" ? result.error : undefined}
              />
            </CollapsiblePane>
            {preview ? (
              <ResumePreviewPanel
                profile={preview}
                company={application.company}
                title={tailoring ? "Preview" : "Your resume"}
                template={template}
                note={
                  tailoring ? "The tailored resume on the Resume tab." : "Not tailored for this job yet."
                }
                fill
                collapsible
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                <Link to="/resume" className="underline underline-offset-4">
                  Set up your profile
                </Link>{" "}
                to see your resume here.
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </AppShell>
  )
}
