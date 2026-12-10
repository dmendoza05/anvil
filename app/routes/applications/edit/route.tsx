import { useMemo, useState } from "react"
import { data, Form, Link, redirect, useSearchParams } from "react-router"
import type { Route } from "./+types/route"
import { IconArchive, IconArchiveOff, IconCircleCheck, IconTrash } from "@tabler/icons-react"

import { ApplicationForm } from "~/components/application-form"
import { AppShell } from "~/components/app-shell/app-shell"
import { friendlyProfileError, ProfileEditor } from "~/components/profile-editor"
import { DiffLegend, ResumePreview } from "~/components/resume-preview/resume-preview"
import { DownloadPdfButton, ResumePreviewPanel } from "~/components/resume-preview/resume-preview-panel"
import { CollapsiblePane } from "~/components/collapsible-pane"
import { JobMatchComparison } from "~/routes/applications/components/job-match"
import { ClaudeCodeTailor, KeywordMatchCard } from "~/routes/applications/edit/components/tailor-panels"
import { CoverLetterTab } from "~/routes/applications/edit/components/cover-letter/cover-letter-tab"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog"
import { PinnedAlertDialogContent, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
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
  updateApplication,
  ValidationError,
  getTimeZone,
} from "~/lib/db/index.server"
import type { Profile } from "~/lib/db/profile.server"
import { STATUS_LABELS } from "~/lib/application-status"
import { formatDate } from "~/lib/format-date"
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

const TABS = ["resume", "compare", "cover-letter", "details"] as const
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

  return {
    application,
    added: formatDate(app.createdAt, getTimeZone()),
    updated: formatDate(app.updatedAt, getTimeZone()),
    archived: app.archivedAt ? formatDate(app.archivedAt, getTimeZone()) : null,
    hasProfile: Boolean(profile),
    tailoring:
      profile && posting
        ? {
            jobDescription: posting,
            // The saved tailored resume, or a fresh draft: the resume with
            // what the posting asks for moved to the front.
            initial: resume ?? prioritizeForJob(profile, posting),
            saved: Boolean(resume),
            masterScore: matchJob(profile, posting)?.score ?? null,
            /** For the before/after comparison. */
            master: profile,
            /** A Claude run already tailoring this application (another tab, or before a reload). */
            claudeJobId: claudeAvailable
              ? (findRunningJob({ kind: "tailor", applicationId: app.id })?.id ?? null)
              : null,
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
    case "archive":
    case "unarchive":
      setApplicationArchived(id, form.get("intent") === "archive")
      return redirect(`/applications/${id}/edit`)
    case "delete":
      deleteApplication(id)
      return redirect("/applications")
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

export default function ApplicationPage({ loaderData, actionData }: Route.ComponentProps) {
  const { application, added, updated, archived, tailoring, coverLetter, fallbackPreview, hasProfile } = loaderData
  const result = actionData as ActionResult | undefined
  const [searchParams, setSearchParams] = useSearchParams()

  const asked = searchParams.get("tab") as Tab | null
  const tab: Tab =
    asked && TABS.includes(asked) && (tailoring || asked === "details") && (coverLetter || asked !== "cover-letter")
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

  // The resume as edited, shared by the editor, the previews and the keyword score.
  const [resume, setResume] = useState<Profile | null>(tailoring?.initial ?? null)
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
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold">
            {application.role} <span className="font-normal text-muted-foreground">at {application.company}</span>
          </h1>
          <ApplicationActions role={application.role} company={application.company} archived={archived !== null} />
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
        {result?.saved && (
          <p role="status" className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
            <IconCircleCheck className="size-4" aria-hidden />
            {result.saved === "resume" ? "Tailored resume saved." : "Job details saved."}
          </p>
        )}
      </header>

      {/*
        On wide screens the workspace is exactly the visible height (100cqh): scrolled
        into view, the tabs sit at the top and each column scrolls on its own below
        them. Narrower, everything flows and the tabs stick to the top.
      */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-4 xl:h-[100cqh] xl:min-h-0">
        {/* Narrow screens: a full-width band, its shadow covering the scroll area's top padding. */}
        <div className="sticky top-0 z-10 -mx-(--shell-pad) shrink-0 bg-background px-(--shell-pad) pb-2 shadow-[0_calc(-1*var(--shell-pad))_0_0_var(--background)] xl:static xl:m-0 xl:p-0 xl:shadow-none">
          <TabsList className="max-w-full overflow-x-auto overflow-y-hidden">
            <TabsTrigger value="resume">Resume</TabsTrigger>
            <TabsTrigger value="compare" disabled={!tailoring}>
              <span className="sm:hidden">Compare</span>
              <span className="hidden sm:inline">Before and after</span>
            </TabsTrigger>
            <TabsTrigger value="cover-letter" disabled={!coverLetter}>
              Cover letter
            </TabsTrigger>
            <TabsTrigger value="details">Job details</TabsTrigger>
          </TabsList>
        </div>

        {/* The score and the AI tailor are about the resume, so only the resume tabs show them. */}
        {tailoring && (tab === "resume" || tab === "compare") && (
          <div className="grid shrink-0 items-start gap-4 lg:grid-cols-2">
            <KeywordMatchCard match={match} masterScore={tailoring.masterScore} saved={tailoring.saved} />
            <div className="flex flex-col gap-2">
              <ClaudeCodeTailor applicationId={application.id} activeJobId={tailoring.claudeJobId} />
              {tailoring.saved && (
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
              )}
            </div>
          </div>
        )}

        {/* Resume and details stay mounted, so unsaved edits survive switching tabs. */}
        <TabsContent value="resume" keepMounted className="xl:min-h-0">
          {tailoring && resume ? (
            <div className="grid items-start gap-8 xl:h-full xl:grid-cols-2">
              <CollapsiblePane title="Resume" className="xl:h-full xl:overflow-y-auto xl:pr-3">
                <ProfileEditor
                  // A fresh editor when the saved resume is discarded.
                  key={String(tailoring.saved)}
                  initial={tailoring.initial}
                  error={result?.errorFor === "resume" ? result.error : undefined}
                  cancelTo="/applications"
                  submitLabel="Save tailored resume"
                  onChange={setResume}
                />
              </CollapsiblePane>
              <ResumePreviewPanel
                profile={resume}
                title="Preview"
                note="Updates as you edit, including changes you haven't saved."
                company={application.company}
                fill
                collapsible
              />
            </div>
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

        {tailoring && resume && (
          <TabsContent value="compare" className="flex flex-col gap-4 xl:min-h-0 xl:overflow-y-auto">
            {masterMatch && match && <JobMatchComparison before={masterMatch} after={match} />}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DiffLegend />
              <DownloadPdfButton profile={resume} company={application.company} />
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <CollapsiblePane title="Before: your resume" headingClassName="text-sm">
                <ResumePreview profile={tailoring.master} compareTo={resume} side="before" />
              </CollapsiblePane>
              <CollapsiblePane title={`After: tailored for ${application.company}`} headingClassName="text-sm">
                <ResumePreview profile={resume} compareTo={tailoring.master} side="after" />
              </CollapsiblePane>
            </div>
          </TabsContent>
        )}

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
                cancelTo="/applications"
                error={result?.errorFor === "details" ? result.error : undefined}
              />
            </CollapsiblePane>
            {preview ? (
              <ResumePreviewPanel
                profile={preview}
                company={application.company}
                title={tailoring ? "Preview" : "Your resume"}
                note={
                  tailoring ? "The resume on the Resume tab, including unsaved edits." : "Not tailored for this job yet."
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

/** Archive (or unarchive) and delete, at the top of the application's page. */
function ApplicationActions({ role, company, archived }: { role: string; company: string; archived: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Form method="post">
        <input type="hidden" name="intent" value={archived ? "unarchive" : "archive"} />
        <Button type="submit" variant="outline" size="sm">
          {archived ? <IconArchiveOff /> : <IconArchive />}
          {archived ? "Unarchive" : "Archive"}
        </Button>
      </Form>
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" />}>
          <IconTrash />
          Delete
        </AlertDialogTrigger>
        <PinnedAlertDialogContent>
          <PinnedDialogHeader>
            <AlertDialogTitle>
              Delete {role} at {company}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the application, its job details and its tailored resume for good. Your resume stays
              as it is.{!archived && " To hide it without losing anything, archive it instead."}
            </AlertDialogDescription>
          </PinnedDialogHeader>
          <PinnedDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Form method="post">
              <input type="hidden" name="intent" value="delete" />
              <Button type="submit" variant="destructive">
                <IconTrash />
                Delete application
              </Button>
            </Form>
          </PinnedDialogFooter>
        </PinnedAlertDialogContent>
      </AlertDialog>
    </div>
  )
}
