import { data, Form, Link, NavLink } from "react-router"
import type { Route } from "./+types/applications"
import { IconPencil, IconPlus, IconSparkles } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell"
import { JobMatchBadge, JobMatchDetails } from "~/components/job-match"
import { Button } from "~/components/ui/button"
import { APPLICATION_STATUSES, type ApplicationStatus } from "~/lib/application-status"
import {
  deleteApplication,
  getProfile,
  listApplications,
  setApplicationStatus,
  ValidationError,
} from "~/lib/db/index.server"
import { formatDate } from "~/lib/format-date"
import { matchJob } from "~/lib/job-match"

const label = (s: string) => s[0].toUpperCase() + s.slice(1)

function parseStatusParam(status: string | undefined): ApplicationStatus | undefined {
  if (status === undefined) return undefined
  if (APPLICATION_STATUSES.includes(status as ApplicationStatus)) return status as ApplicationStatus
  throw data("Not found", { status: 404 })
}

export function meta({ params }: Route.MetaArgs) {
  return [{ title: `${params.status ? `${label(params.status)} job applications` : "Job Applications"} · Anvil` }]
}

export function loader({ params, request }: Route.LoaderArgs) {
  const status = parseStatusParam(params.status)
  const profile = getProfile()
  const applications = listApplications(status).map(({ resume, jobDescription, ...app }) => {
    // Score the tailored resume if there is one, otherwise the master resume.
    const scored = resume ?? profile
    return {
      ...app,
      added: formatDate(app.createdAt),
      tailored: Boolean(resume),
      hasJobDescription: Boolean(jobDescription),
      match: scored && jobDescription ? matchJob(scored, jobDescription) : null,
    }
  })
  // Set by the add-application page, to open the new application's breakdown.
  const opened = Number(new URL(request.url).searchParams.get("match")) || null
  return { status, applications, hasProfile: Boolean(profile), opened }
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  const id = Number(form.get("id"))
  try {
    switch (form.get("intent")) {
      case "status":
        setApplicationStatus(id, form.get("status"))
        return { error: null }
      case "delete":
        deleteApplication(id)
        return { error: null }
      default:
        return data({ error: "Unknown action." }, { status: 400 })
    }
  } catch (error) {
    if (error instanceof ValidationError) return data({ error: error.message }, { status: 400 })
    throw error
  }
}

export default function Applications({ loaderData, actionData }: Route.ComponentProps) {
  const { status, applications, hasProfile, opened } = loaderData

  return (
    <AppShell
      crumbs={
        status
          ? [{ label: "Job Applications", to: "/applications" }, { label: label(status) }]
          : [{ label: "Job Applications" }]
      }
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Job Applications</h1>
          <p className="text-sm text-muted-foreground">The jobs you're applying to.</p>
        </div>
        <Button nativeButton={false} render={<Link to="/applications/new" />}>
          <IconPlus />
          Add application
        </Button>
      </header>

      <nav aria-label="Filter by status" className="flex gap-1 border-b">
        {[{ to: "/applications", text: "All" }, ...APPLICATION_STATUSES.map((s) => ({ to: `/applications/${s}`, text: label(s) }))].map(
          (tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end
              className={({ isActive }) =>
                `-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                }`
              }
            >
              {tab.text}
            </NavLink>
          ),
        )}
      </nav>

      {actionData?.error && (
        <p role="alert" className="text-sm text-destructive">
          {actionData.error}
        </p>
      )}

      <section className="rounded-xl border">
        {applications.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {status ? `No ${status} applications.` : "No applications yet."}
            </p>
            {!status && (
              <Button variant="outline" nativeButton={false} render={<Link to="/applications/new" />}>
                Add your first application
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y">
            {applications.map((app) => (
              <li key={app.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{app.role}</span>
                    {app.match && <JobMatchBadge match={app.match} />}
                    {app.tailored && (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                        Resume tailored
                      </span>
                    )}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {app.jobUrl ? (
                      <a href={app.jobUrl} target="_blank" rel="noreferrer" className="hover:underline">
                        {app.company}
                      </a>
                    ) : (
                      app.company
                    )}
                    {" · "}
                    <time dateTime={app.createdAt}>Added {app.added}</time>
                  </p>
                </div>
                <Form method="post" className="flex items-center gap-2">
                  <input type="hidden" name="intent" value="status" />
                  <input type="hidden" name="id" value={app.id} />
                  <select
                    name="status"
                    defaultValue={app.status}
                    aria-label={`Status for ${app.role} at ${app.company}`}
                    onChange={(e) => e.currentTarget.form?.requestSubmit()}
                    className="h-9 rounded-md border border-input bg-transparent px-2 text-sm capitalize"
                  >
                    {APPLICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Form>
                <Button variant="outline" size="sm" nativeButton={false} render={<Link to={`/applications/${app.id}/resume`} />}>
                  <IconSparkles />
                  {app.tailored ? "Edit tailored resume" : "Tailor resume"}
                </Button>
                <Button variant="ghost" size="sm" nativeButton={false} render={<Link to={`/applications/${app.id}/edit`} />}>
                  <IconPencil />
                  Edit
                </Button>
                <Form
                  method="post"
                  onSubmit={(e) => {
                    if (!confirm(`Delete ${app.role} at ${app.company}?`)) e.preventDefault()
                  }}
                >
                  <input type="hidden" name="intent" value="delete" />
                  <input type="hidden" name="id" value={app.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Delete
                  </Button>
                </Form>
                {app.match ? (
                  <JobMatchDetails match={app.match} against={app.tailored ? "tailored" : "profile"} open={app.id === opened} />
                ) : (
                  <p className="basis-full text-xs text-muted-foreground">
                    {!app.hasJobDescription
                      ? "Add the job description to see how well your resume matches it."
                      : !hasProfile
                        ? "Set up your profile to see how well your resume matches this job."
                        : "No match score: the job description doesn't name skills Anvil recognizes."}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  )
}
