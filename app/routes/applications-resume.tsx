import { useMemo, useState } from "react"
import { data, Form, Link, redirect } from "react-router"
import type { Route } from "./+types/applications-resume"
import { IconCheck, IconCopy } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell"
import { AskClaudeButton, useCanRunClaude } from "~/components/claude-run"
import { DiffLegend, ResumePreview } from "~/components/resume-preview"
import { DownloadPdfButton, ResumePreviewPanel } from "~/components/resume-preview-panel"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { canRunClaude, findRunningJob } from "~/lib/claude-runner.server"
import { JobMatchBadge } from "~/components/job-match"
import { friendlyProfileError, ProfileEditor } from "~/components/profile-editor"
import { Button } from "~/components/ui/button"
import {
  clearTailoredResume,
  getApplication,
  getProfile,
  saveTailoredResume,
  ValidationError,
} from "~/lib/db/index.server"
import type { Profile } from "~/lib/db/profile.server"
import { matchJob, prioritizeForJob } from "~/lib/job-match"

function parseId(id: string): number {
  const n = Number(id)
  if (!Number.isInteger(n) || n <= 0) throw data("Not found", { status: 404 })
  return n
}

export function meta({ loaderData }: Route.MetaArgs) {
  const app = loaderData?.application
  return [{ title: `Tailor resume${app ? ` for ${app.role} at ${app.company}` : ""} · Anvil` }]
}

export function loader({ params, request }: Route.LoaderArgs) {
  const app = getApplication(parseId(params.id))
  if (!app) throw data("Not found", { status: 404 })
  const profile = getProfile()
  const application = { id: app.id, company: app.company, role: app.role, jobDescription: app.jobDescription }
  if (!profile || !app.jobDescription) {
    return { application, ready: false as const, hasProfile: Boolean(profile) }
  }
  return {
    application,
    ready: true as const,
    jobDescription: app.jobDescription,
    // An existing tailored resume, or a fresh draft: the master resume with what
    // the posting asks for moved to the front.
    initial: app.resume ?? prioritizeForJob(profile, app.jobDescription),
    saved: Boolean(app.resume),
    masterScore: matchJob(profile, app.jobDescription)?.score ?? null,
    /** For the before/after comparison. */
    master: profile,
    /** A Claude run already tailoring this application (from another tab, or before a reload). */
    claudeJobId: canRunClaude(request) ? (findRunningJob({ kind: "tailor", applicationId: app.id })?.id ?? null) : null,
  }
}

export async function action({ params, request }: Route.ActionArgs) {
  const id = parseId(params.id)
  const form = await request.formData()
  if (form.get("intent") === "reset") {
    clearTailoredResume(id)
    return redirect(`/applications/${id}/resume`)
  }
  try {
    if (!saveTailoredResume(id, JSON.parse(String(form.get("profile") ?? "null")))) {
      throw data("Not found", { status: 404 })
    }
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data({ error: friendlyProfileError(error.message) }, { status: 400 })
    }
    throw error
  }
  return redirect(`/applications?match=${id}`)
}

export default function TailorResume({ loaderData, actionData }: Route.ComponentProps) {
  const { application } = loaderData

  return (
    <AppShell crumbs={[{ label: "Job Applications", to: "/applications" }, { label: "Tailor resume" }]}>
      <header className="max-w-3xl">
        <h1 className="text-2xl font-semibold">Tailor your resume</h1>
        <p className="mt-1 text-muted-foreground">
          For {application.role} at {application.company}. Changes here are saved to this application only; your
          master resume stays as it is.
        </p>
      </header>

      {loaderData.ready ? (
        <Tailor
          // Start a fresh editor when the saved resume is discarded.
          key={String(loaderData.saved)}
          applicationId={application.id}
          jobDescription={loaderData.jobDescription}
          initial={loaderData.initial}
          saved={loaderData.saved}
          masterScore={loaderData.masterScore}
          master={loaderData.master}
          claudeJobId={loaderData.claudeJobId}
          company={application.company}
          error={actionData?.error}
        />
      ) : (
        <div className="flex max-w-3xl flex-col items-start gap-3 rounded-xl border p-6">
          <p className="text-sm text-muted-foreground">
            {!loaderData.hasProfile
              ? "Set up your profile first: Anvil tailors your master resume to each job."
              : "Add the job description to this application first: Anvil tailors your resume to it."}
          </p>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to={!loaderData.hasProfile ? "/user" : `/applications/${application.id}/edit`} />}
          >
            {!loaderData.hasProfile ? "Set up your profile" : "Edit application"}
          </Button>
        </div>
      )}
    </AppShell>
  )
}

function Tailor({
  applicationId,
  jobDescription,
  initial,
  saved,
  masterScore,
  master,
  claudeJobId,
  company,
  error,
}: {
  applicationId: number
  jobDescription: string
  initial: Profile
  saved: boolean
  masterScore: number | null
  master: Profile
  claudeJobId: string | null
  company: string
  error?: string
}) {
  const [resume, setResume] = useState(initial)
  const [view, setView] = useState<"edit" | "compare">("edit")
  // matchJob is plain TypeScript, so the score updates as you type.
  const match = useMemo(() => matchJob(resume, jobDescription), [resume, jobDescription])
  const skillsOnly = match?.matched.filter((k) => k.skillsOnly) ?? []

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-xl border p-4 text-sm">
          <h2 className="font-semibold">Keyword match</h2>
          {match ? (
            <>
              <p className="flex flex-wrap items-center gap-2">
                <JobMatchBadge match={match} />
                {masterScore !== null && match.score !== masterScore && (
                  <span className="text-muted-foreground tabular-nums">
                    {match.score > masterScore ? "up" : "down"} from {masterScore}% on your master resume
                  </span>
                )}
              </p>
              {match.missing.length > 0 ? (
                <div>
                  <p className="mb-1.5 font-medium">Missing from this resume</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {match.missing.map((k) => (
                      <li key={k.term} className="rounded-md border border-dashed px-2 py-0.5 text-xs">
                        {k.term}
                        {k.importance === "preferred" && <span className="text-muted-foreground"> · nice to have</span>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Add one only where it's true: in a bullet that shows where you used it, or in your skills if you
                    have it. Recruiters ask about everything on your resume.
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground">This resume names every keyword Anvil found in the posting.</p>
              )}
              {skillsOnly.length > 0 && (
                <p className="text-muted-foreground">
                  Only in your skills: {skillsOnly.map((k) => k.term).join(", ")}. Mention them in a bullet where you
                  used them.
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">
              No score: the job description doesn't name skills Anvil recognizes.
            </p>
          )}
          {!saved && (
            <p className="text-xs text-muted-foreground">
              This draft is your master resume with the skills, bullets and projects the posting asks for moved to the
              top. Nothing was added or reworded.
            </p>
          )}
        </section>

        <div className="flex flex-col gap-2">
          <ClaudeCodeTailor applicationId={applicationId} activeJobId={claudeJobId} />
          {saved && (
            <Form
              method="post"
              onSubmit={(e) => {
                if (!confirm("Discard this tailored resume and start again from your master resume?")) e.preventDefault()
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

      {/*
        On wide screens the workspace is exactly the visible height (100cqh): scrolled
        into view, the tabs sit at the top and the editor and preview scroll on their
        own below them. Narrower, everything flows and the tabs stick to the top.
      */}
      <Tabs
        value={view}
        onValueChange={(v) => setView(v as typeof view)}
        className="gap-4 xl:h-[100cqh] xl:min-h-0"
      >
        <TabsList className="sticky top-0 z-10 shrink-0 xl:static">
          <TabsTrigger value="edit">Edit</TabsTrigger>
          <TabsTrigger value="compare">Before and after</TabsTrigger>
        </TabsList>

        {/* Kept mounted so unsaved edits survive a look at the comparison. */}
        <TabsContent value="edit" keepMounted className="xl:min-h-0">
          <div className="grid items-start gap-8 xl:h-full xl:grid-cols-2">
            <div className="xl:h-full xl:overflow-y-auto xl:pr-3">
              <ProfileEditor
                initial={initial}
                error={error}
                cancelTo="/applications"
                submitLabel="Save tailored resume"
                onChange={setResume}
              />
            </div>
            <ResumePreviewPanel
              profile={resume}
              title="Preview"
              note="Updates as you edit, including changes you haven't saved."
              company={company}
              fill
            />
          </div>
        </TabsContent>

        <TabsContent value="compare" className="flex flex-col gap-4 xl:min-h-0 xl:overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DiffLegend />
            <DownloadPdfButton profile={resume} company={company} />
          </div>
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold">Before: your master resume</h2>
              <ResumePreview profile={master} compareTo={resume} side="before" />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold">After: tailored for {company}</h2>
              <ResumePreview profile={resume} compareTo={master} side="after" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Your master resume doesn't change: the tailored copy is saved to this application only.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  )
}

/**
 * Lets Claude Code tailor this application: a button when Anvil is open on this
 * computer with Claude Code installed, otherwise the command with a copy button.
 */
function ClaudeCodeTailor({ applicationId, activeJobId }: { applicationId: number; activeJobId: string | null }) {
  const command = `/mcp__anvil__tailor_resume ${applicationId}`
  const [copied, setCopied] = useState(false)

  if (useCanRunClaude()) {
    return (
      <section className="flex flex-col items-start gap-2 rounded-xl border p-4 text-sm">
        <h2 className="font-semibold">Let Claude tailor it</h2>
        <p className="text-muted-foreground">
          Claude rewrites bullets in the posting's terms, using only facts from your profile. Where it needs a number
          you haven't given, it leaves it out and tells you.
        </p>
        <AskClaudeButton
          task="tailor"
          applicationId={applicationId}
          activeJobId={activeJobId}
          confirm={{
            title: "Run Claude Code on this computer?",
            action: "Tailor with Claude",
            description: (
              <div className="flex flex-col gap-2">
                <p>
                  Anvil starts Claude Code in the background. It reads your master resume and this job description,
                  then saves a tailored copy to this application only. Your master resume, skills included, stays as
                  it is.
                </p>
                <p>
                  It uses your Claude account's usage and takes a few minutes. Unsaved edits on this page are replaced
                  when it saves.
                </p>
              </div>
            ),
          }}
        >
          Tailor with Claude
        </AskClaudeButton>
        <p className="text-xs text-muted-foreground">
          Unsaved edits on this page are replaced when Claude saves. To answer Claude's questions as it works, run{" "}
          <code className="font-mono">{command}</code> in Claude Code instead.
        </p>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-2 rounded-xl border p-4 text-sm">
      <h2 className="font-semibold">Let Claude Code tailor it</h2>
      <p className="text-muted-foreground">
        Claude rewrites bullets in the posting's terms, using only facts from your profile, and asks you for any
        numbers it needs. Run this in Claude Code from the Anvil folder, then refresh this page.
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1.5 font-mono text-xs">{command}</code>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={copied ? "Copied" : "Copy command"}
          onClick={async () => {
            await navigator.clipboard.writeText(command)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
        >
          {copied ? <IconCheck /> : <IconCopy />}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Unsaved edits on this page are replaced when Claude saves.</p>
    </section>
  )
}
