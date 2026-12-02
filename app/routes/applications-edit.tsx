import { useMemo, useState } from "react"
import { data, Form, Link, redirect, useSearchParams } from "react-router"
import type { Route } from "./+types/applications-edit"
import { IconCircleCheck } from "@tabler/icons-react"

import { ApplicationForm } from "~/components/application-form"
import { AppShell } from "~/components/app-shell"
import { friendlyProfileError, ProfileEditor } from "~/components/profile-editor"
import { DiffLegend, ResumePreview } from "~/components/resume-preview"
import { DownloadPdfButton, ResumePreviewPanel } from "~/components/resume-preview-panel"
import { ClaudeCodeTailor, KeywordMatchCard } from "~/components/tailor-panels"
import { Button } from "~/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { canRunClaude, findRunningJob } from "~/lib/claude-runner.server"
import {
  clearTailoredResume,
  getApplication,
  getProfile,
  saveTailoredResume,
  updateApplication,
  ValidationError,
} from "~/lib/db/index.server"
import type { Profile } from "~/lib/db/profile.server"
import { formatDate } from "~/lib/format-date"
import { matchJob, prioritizeForJob } from "~/lib/job-match"

/**
 * One page per job application: its tailored resume (with a live preview and a
 * before/after comparison against the master resume) and its job details.
 * /applications/:id/resume redirects here.
 */

const TABS = ["resume", "compare", "details"] as const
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

export async function loader({ params, request }: Route.LoaderArgs) {
  const app = getApplication(parseId(params.id))
  if (!app) throw data("Not found", { status: 404 })
  const { resume, ...application } = app
  const profile = getProfile()
  const claudeAvailable = await canRunClaude(request)

  return {
    application,
    added: formatDate(app.createdAt),
    updated: formatDate(app.updatedAt),
    hasProfile: Boolean(profile),
    tailoring:
      profile && app.jobDescription
        ? {
            jobDescription: app.jobDescription,
            // The saved tailored resume, or a fresh draft: the master resume with
            // what the posting asks for moved to the front.
            initial: resume ?? prioritizeForJob(profile, app.jobDescription),
            saved: Boolean(resume),
            masterScore: matchJob(profile, app.jobDescription)?.score ?? null,
            /** For the before/after comparison. */
            master: profile,
            /** A Claude run already tailoring this application (another tab, or before a reload). */
            claudeJobId: claudeAvailable
              ? (findRunningJob({ kind: "tailor", applicationId: app.id })?.id ?? null)
              : null,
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

  if (form.get("intent") === "reset") {
    clearTailoredResume(id)
    return redirect(`/applications/${id}/edit`)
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
  const { application, added, updated, tailoring, fallbackPreview, hasProfile } = loaderData
  const result = actionData as ActionResult | undefined
  const [searchParams, setSearchParams] = useSearchParams()

  const asked = searchParams.get("tab") as Tab | null
  const tab: Tab =
    asked && TABS.includes(asked) && (tailoring || asked === "details") ? asked : tailoring ? "resume" : "details"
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
  const preview = resume ?? fallbackPreview

  return (
    <AppShell crumbs={[{ label: "Job Applications", to: "/applications" }, { label: application.company }]}>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">
          {application.role} <span className="font-normal text-muted-foreground">at {application.company}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          <span className="capitalize">{application.status}</span> · Added {added}
          {updated !== added && ` · last changed ${updated}`}. The tailored resume is saved to this application only;
          your master resume stays as it is.
        </p>
        {result?.saved && (
          <p role="status" className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
            <IconCircleCheck className="size-4" aria-hidden />
            {result.saved === "resume" ? "Tailored resume saved." : "Job details saved."}
          </p>
        )}
      </header>

      {tailoring && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <KeywordMatchCard match={match} masterScore={tailoring.masterScore} saved={tailoring.saved} />
          <div className="flex flex-col gap-2">
            <ClaudeCodeTailor applicationId={application.id} activeJobId={tailoring.claudeJobId} />
            {tailoring.saved && (
              <Form
                method="post"
                onSubmit={(e) => {
                  if (!confirm("Discard this tailored resume and start again from your master resume?"))
                    e.preventDefault()
                }}
              >
                <input type="hidden" name="intent" value="reset" />
                <Button type="submit" variant="ghost" size="sm">
                  Start over from master resume
                </Button>
              </Form>
            )}
          </div>
        </div>
      )}

      {/*
        On wide screens the workspace is exactly the visible height (100cqh): scrolled
        into view, the tabs sit at the top and each column scrolls on its own below
        them. Narrower, everything flows and the tabs stick to the top.
      */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-4 xl:h-[100cqh] xl:min-h-0">
        {/* Narrow screens: a full-width band, its shadow covering the scroll area's top padding. */}
        <div className="sticky top-0 z-10 -mx-4 shrink-0 bg-background px-4 pb-2 shadow-[0_-1rem_0_0_var(--background)] xl:static xl:m-0 xl:p-0 xl:shadow-none">
          <TabsList>
            <TabsTrigger value="resume">Resume</TabsTrigger>
            <TabsTrigger value="compare" disabled={!tailoring}>
              Before and after
            </TabsTrigger>
            <TabsTrigger value="details">Job details</TabsTrigger>
          </TabsList>
        </div>

        {/* Resume and details stay mounted, so unsaved edits survive switching tabs. */}
        <TabsContent value="resume" keepMounted className="xl:min-h-0">
          {tailoring && resume ? (
            <div className="grid items-start gap-8 xl:h-full xl:grid-cols-2">
              <div className="xl:h-full xl:overflow-y-auto xl:pr-3">
                <ProfileEditor
                  // A fresh editor when the saved resume is discarded.
                  key={String(tailoring.saved)}
                  initial={tailoring.initial}
                  error={result?.errorFor === "resume" ? result.error : undefined}
                  cancelTo="/applications"
                  submitLabel="Save tailored resume"
                  onChange={setResume}
                />
              </div>
              <ResumePreviewPanel
                profile={resume}
                title="Preview"
                note="Updates as you edit, including changes you haven't saved."
                company={application.company}
                fill
              />
            </div>
          ) : (
            <div className="flex max-w-3xl flex-col items-start gap-3 rounded-xl border p-6">
              <p className="text-sm text-muted-foreground">
                {!hasProfile
                  ? "Set up your profile first: Anvil tailors your master resume to each job."
                  : "Add the job description first: Anvil tailors your resume to it."}
              </p>
              {!hasProfile ? (
                <Button variant="outline" nativeButton={false} render={<Link to="/user" />}>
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DiffLegend />
              <DownloadPdfButton profile={resume} company={application.company} />
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <div className="flex flex-col gap-2">
                <h2 className="text-sm font-semibold">Before: your master resume</h2>
                <ResumePreview profile={tailoring.master} compareTo={resume} side="before" />
              </div>
              <div className="flex flex-col gap-2">
                <h2 className="text-sm font-semibold">After: tailored for {application.company}</h2>
                <ResumePreview profile={resume} compareTo={tailoring.master} side="after" />
              </div>
            </div>
          </TabsContent>
        )}

        <TabsContent value="details" keepMounted className="xl:min-h-0">
          <div className="grid items-start gap-8 xl:h-full xl:grid-cols-2">
            <div className="xl:h-full xl:overflow-y-auto xl:pr-3">
              <ApplicationForm
                initial={application}
                submitLabel="Save job details"
                cancelTo="/applications"
                error={result?.errorFor === "details" ? result.error : undefined}
              />
            </div>
            {preview ? (
              <ResumePreviewPanel
                profile={preview}
                company={application.company}
                title={tailoring ? "Preview" : "Your master resume"}
                note={
                  tailoring ? "The resume on the Resume tab, including unsaved edits." : "Not tailored for this job yet."
                }
                fill
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                <Link to="/user" className="underline underline-offset-4">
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
