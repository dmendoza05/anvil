import { data, Form, Link, NavLink, useLocation, useSearchParams } from "react-router"
import type { Route } from "./+types/route"
import { IconPlus, IconSortAscending, IconSortDescending } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell/app-shell"
import { JobMatchBadge, JobMatchDetails } from "~/routes/applications/components/job-match"
import { Button } from "~/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import {
  applyListOptions,
  defaultDir,
  isFiltered,
  parseListOptions,
  type ListOptions,
  type SortField,
  type TailoredFilter,
} from "~/lib/application-list"
import { APPLICATION_STATUSES, STATUS_LABELS, statusMessage, type ApplicationStatus } from "~/lib/application-status"
import {
  deleteApplication,
  getProfile,
  listApplications,
  setApplicationStatus,
  ValidationError,
} from "~/lib/db/index.server"
import { formatDate } from "~/lib/format-date"
import { matchJob } from "~/lib/job-match"

const label = (view: View) => (view === "archived" ? "Archived" : STATUS_LABELS[view])

/** The list's tab: one status, or the archived applications (/applications/archived). */
type View = ApplicationStatus | "archived"

function parseStatusParam(status: string | undefined): View | undefined {
  if (status === undefined) return undefined
  if (status === "archived" || APPLICATION_STATUSES.includes(status as ApplicationStatus)) return status as View
  throw data("Not found", { status: 404 })
}

export function meta({ loaderData }: Route.MetaArgs) {
  const status = loaderData?.status
  return [{ title: `${status ? `${label(status)} job applications` : "Job Applications"} · Anvil` }]
}

export function loader({ params, request }: Route.LoaderArgs) {
  const status = parseStatusParam(params.status)
  const profile = getProfile()
  const url = new URL(request.url)
  const options = parseListOptions(url.searchParams)
  const all = (
    status === "archived" ? listApplications(undefined, { archived: "only" }) : listApplications(status)
  ).map(({ resume, jobDescription, ...app }) => {
    // Score the tailored resume if there is one, otherwise the master resume.
    const scored = resume ?? profile
    return {
      ...app,
      added: formatDate(app.createdAt),
      archived: app.archivedAt ? formatDate(app.archivedAt) : null,
      tailored: Boolean(resume),
      hasJobDescription: Boolean(jobDescription),
      match: scored && jobDescription ? matchJob(scored, jobDescription) : null,
    }
  })
  const applications = applyListOptions(all, options)
  // Set by the add-application page, to open the new application's breakdown.
  const opened = Number(url.searchParams.get("match")) || null
  // Picked here, not in the page, so the server and the browser show the same one.
  const subheader =
    status === undefined
      ? "The jobs you're applying to."
      : status === "archived"
        ? "Applications you've put away. Their details and tailored resumes are kept."
        : statusMessage(status)
  return { status, subheader, applications, total: all.length, options, hasProfile: Boolean(profile), opened }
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
  const { status, subheader, applications, total, options, hasProfile, opened } = loaderData
  const { search } = useLocation()
  // Keep sort and filter when switching status tabs (but not the one-off ?match=).
  const keep = new URLSearchParams(search)
  keep.delete("match")
  const keptSearch = keep.size ? `?${keep}` : ""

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
          <p className="text-sm text-muted-foreground">{subheader}</p>
        </div>
        <Button nativeButton={false} render={<Link to="/applications/new" />}>
          <IconPlus />
          Add application
        </Button>
      </header>

      <nav aria-label="Filter by status" className="flex gap-1 overflow-x-auto border-b [scrollbar-width:none]">
        {[
          { to: "/applications", text: "All" },
          ...APPLICATION_STATUSES.map((s) => ({ to: `/applications/${s}`, text: label(s) })),
          { to: "/applications/archived", text: "Archived" },
        ].map(
          (tab) => (
            <NavLink
              key={tab.to}
              to={{ pathname: tab.to, search: keptSearch }}
              end
              className={({ isActive }) =>
                `-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                }`
              }
            >
              {tab.text}
            </NavLink>
          ),
        )}
      </nav>

      <ListToolbar options={options} shown={applications.length} total={total} />

      {actionData?.error && (
        <p role="alert" className="text-sm text-destructive">
          {actionData.error}
        </p>
      )}

      <section className="rounded-xl border">
        {applications.length === 0 && total > 0 ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">No applications match this filter.</p>
            <ClearFilterButton />
          </div>
        ) : applications.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {status === "archived"
                ? "No archived applications. Archive one from its page to tidy up the list without deleting it."
                : status
                  ? `No ${label(status)} applications.`
                  : "No applications yet."}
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
                {/* A 16rem basis: when the actions don't fit beside the title, they wrap below it instead of squeezing it. */}
                <div className="min-w-0 flex-[1_1_16rem]">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    <Link to={`/applications/${app.id}/edit`} className="max-w-full truncate hover:underline underline-offset-4">
                      {app.role}
                    </Link>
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
                    {app.archived && (
                      <>
                        {" · "}
                        <time dateTime={app.archivedAt ?? undefined}>Archived {app.archived}</time>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                <Form method="post" className="flex items-center gap-2">
                  <input type="hidden" name="intent" value="status" />
                  <input type="hidden" name="id" value={app.id} />
                  <select
                    name="status"
                    defaultValue={app.status}
                    aria-label={`Status for ${app.role} at ${app.company}`}
                    onChange={(e) => e.currentTarget.form?.requestSubmit()}
                    className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    {APPLICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </Form>
                </div>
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

const SORT_LABELS: Record<SortField, string> = { added: "Date added", title: "Title", score: "Match score" }
const TAILORED_LABELS: Record<TailoredFilter, string> = { all: "All resumes", yes: "Tailored", no: "Not tailored" }

/** Puts list options in the URL, leaving out defaults so plain /applications stays plain. */
function useSetListOption() {
  const [, setSearchParams] = useSearchParams()
  return (patch: Partial<ListOptions>) =>
    setSearchParams(
      (params) => {
        const next = { ...parseListOptions(params), ...patch }
        // A new sort field starts in its natural direction.
        if (patch.sort && !patch.dir) next.dir = defaultDir(patch.sort)
        params.delete("match")
        const set = (key: string, value: string, fallback: string) =>
          value === fallback ? params.delete(key) : params.set(key, value)
        set("sort", next.sort, "added")
        set("dir", next.dir, defaultDir(next.sort))
        set("tailored", next.tailored, "all")
        return params
      },
      { preventScrollReset: true },
    )
}

function ClearFilterButton() {
  const setOption = useSetListOption()
  return (
    <Button variant="outline" size="sm" onClick={() => setOption({ tailored: "all" })}>
      Clear filter
    </Button>
  )
}

/** Sort field, direction, and the tailored filter. */
function ListToolbar({ options, shown, total }: { options: ListOptions; shown: number; total: number }) {
  const setOption = useSetListOption()
  const asc = options.dir === "asc"
  const dirLabel =
    options.sort === "title"
      ? asc ? "A to Z" : "Z to A"
      : options.sort === "score"
        ? asc ? "Lowest first" : "Highest first"
        : asc ? "Oldest first" : "Newest first"

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={options.sort}
        items={SORT_LABELS}
        onValueChange={(value) => value && setOption({ sort: value as SortField })}
      >
        <SelectTrigger size="sm" aria-label="Sort by" className="min-w-0 flex-1 sm:min-w-40 sm:flex-none">
          <span className="text-muted-foreground">Sort:</span>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(SORT_LABELS).map(([value, text]) => (
            <SelectItem key={value} value={value}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        variant="outline"
        size="sm"
        onClick={() => setOption({ dir: asc ? "desc" : "asc" })}
        aria-label={`Sort direction: ${dirLabel}. Click to reverse.`}
      >
        {asc ? <IconSortAscending /> : <IconSortDescending />}
        {dirLabel}
      </Button>

      <Select
        value={options.tailored}
        items={TAILORED_LABELS}
        onValueChange={(value) => value && setOption({ tailored: value as TailoredFilter })}
      >
        <SelectTrigger size="sm" aria-label="Filter by tailored resume" className="w-full sm:w-auto sm:min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(TAILORED_LABELS).map(([value, text]) => (
            <SelectItem key={value} value={value}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {isFiltered(options) && (
        <p className="text-sm text-muted-foreground tabular-nums">
          Showing {shown} of {total}
        </p>
      )}
    </div>
  )
}
