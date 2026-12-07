import { Form, Link } from "react-router"

import { JobMatchBadge, JobMatchDetails } from "~/routes/applications/components/job-match"
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from "~/lib/application-status"
import type { ListLayout } from "~/lib/application-list"
import type { JobMatch } from "~/lib/job-match"

export type ListApplication = {
  id: number
  role: string
  company: string
  jobUrl: string | null
  status: ApplicationStatus
  createdAt: string
  added: string
  archivedAt: string | null
  archived: string | null
  tailored: boolean
  hasJobDescription: boolean
  match: JobMatch | null
}

/**
 * One status's applications (or the archived ones), as rows or as cards in a
 * grid. Rows have room for the match breakdown; cards show only its score.
 */
export function ApplicationListView({
  applications,
  layout,
  hasProfile,
  opened,
}: {
  applications: ListApplication[]
  layout: ListLayout
  hasProfile: boolean
  /** The application whose match breakdown starts open. */
  opened: number | null
}) {
  if (layout === "grid") {
    return (
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {applications.map((app) => (
          <li key={app.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground">
            <div className="min-w-0 flex-1">
              <Link
                to={`/applications/${app.id}/edit`}
                className="line-clamp-2 font-medium underline-offset-4 hover:underline"
              >
                {app.role}
              </Link>
              <p className="truncate text-sm text-muted-foreground">
                <Company app={app} />
              </p>
            </div>
            <Badges app={app} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                <Dates app={app} />
              </p>
              <StatusSelect app={app} />
            </div>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className="divide-y rounded-xl border">
      {applications.map((app) => (
        <li key={app.id} className="flex flex-wrap items-center gap-3 p-4">
          {/* A 16rem basis: when the actions don't fit beside the title, they wrap below it instead of squeezing it. */}
          <div className="min-w-0 flex-[1_1_16rem]">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
              <Link to={`/applications/${app.id}/edit`} className="max-w-full truncate underline-offset-4 hover:underline">
                {app.role}
              </Link>
              <Badges app={app} />
            </p>
            <p className="truncate text-sm text-muted-foreground">
              <Company app={app} />
              {" · "}
              <Dates app={app} />
            </p>
          </div>
          <StatusSelect app={app} />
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
  )
}

function Company({ app }: { app: ListApplication }) {
  return app.jobUrl ? (
    <a href={app.jobUrl} target="_blank" rel="noreferrer" className="hover:underline">
      {app.company}
    </a>
  ) : (
    <>{app.company}</>
  )
}

function Dates({ app }: { app: ListApplication }) {
  return (
    <>
      <time dateTime={app.createdAt}>Added {app.added}</time>
      {app.archived && (
        <>
          {" · "}
          <time dateTime={app.archivedAt ?? undefined}>Archived {app.archived}</time>
        </>
      )}
    </>
  )
}

function Badges({ app }: { app: ListApplication }) {
  if (!app.match && !app.tailored) return null
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {app.match && <JobMatchBadge match={app.match} />}
      {app.tailored && (
        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
          Resume tailored
        </span>
      )}
    </span>
  )
}

/** Changes the status as soon as another is picked. */
function StatusSelect({ app }: { app: ListApplication }) {
  return (
    <Form method="post">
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
  )
}
