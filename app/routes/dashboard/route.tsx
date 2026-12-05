import { Link } from "react-router"
import type { Route } from "./+types/route"
import { IconPlus } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell/app-shell"
import { Button } from "~/components/ui/button"
import { APPLICATION_STATUSES, STATUS_LABELS } from "~/lib/application-status"
import { getProfile, listApplications, listResumeActivity } from "~/lib/db/index.server"
import { AddApplicationDialog } from "~/components/add-application-dialog"
import { ApplicationCalendar, toCalendarEntry } from "~/components/application-calendar"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Dashboard · Anvil" }]
}

export function loader() {
  const applications = listApplications()
  const counts = Object.fromEntries(
    APPLICATION_STATUSES.map((s) => [s, applications.filter((a) => a.status === s).length]),
  ) as Record<(typeof APPLICATION_STATUSES)[number], number>
  const profile = getProfile()
  return {
    // Only the name: the page doesn't need the rest of the profile.
    profileName: profile?.name ?? null,
    counts,
    recent: applications.slice(0, 5).map(({ id, company, role, status }) => ({ id, company, role, status })),
    // Archived ones too: the calendar is a record of when each job was added.
    calendar: listApplications(undefined, { archived: "include" }).map(toCalendarEntry),
    // Which parts of the master resume changed on which day.
    resumeActivity: listResumeActivity(),
  }
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { profileName, counts, recent, calendar, resumeActivity } = loaderData

  return (
    <AppShell crumbs={[{ label: "Dashboard" }]}>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{profileName ? `Hi, ${profileName}` : "Welcome to Anvil"}</h1>
          <p className="text-sm text-muted-foreground">
            Track the jobs you're applying to. Everything is saved on this machine.
          </p>
        </div>
      </header>

      {!profileName && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <div>
            <p className="font-medium">Set up your profile first</p>
            <p className="text-sm text-muted-foreground">
              Anvil tailors your resume from your profile. Upload a resume, import one, or type it in.
            </p>
          </div>
          <Button nativeButton={false} render={<Link to="/resume" />}>
            Set up profile
          </Button>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AddApplicationDialog
          trigger={
            <button
              type="button"
              className="flex flex-col items-center justify-center gap-2 rounded-xl bg-emerald-600 p-4 text-sm font-medium text-white transition-colors outline-none hover:bg-emerald-700 focus-visible:ring-3 focus-visible:ring-emerald-600/50 dark:hover:bg-emerald-500"
            >
              <IconPlus className="size-6" />
              Add application
            </button>
          }
        />
        {APPLICATION_STATUSES.map((s) => (
          <Link
            key={s}
            to={`/applications?status=${s}`}
            className="rounded-xl border p-4 transition-colors hover:bg-muted/50"
          >
            <p className="text-sm text-muted-foreground">{STATUS_LABELS[s]}</p>
            <p className="text-3xl font-semibold tabular-nums">{counts[s]}</p>
          </Link>
        ))}
      </section>

      <ApplicationCalendar entries={calendar} activity={resumeActivity} />

      <section className="rounded-xl border">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="font-medium">Recent applications</h2>
          <Link to="/applications" className="text-sm text-muted-foreground hover:text-foreground">
            View all
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            No applications yet.{" "}
            <AddApplicationDialog
              trigger={
                <button type="button" className="underline underline-offset-4">
                  Add the first job you're applying to
                </button>
              }
            />
            .
          </p>
        ) : (
          <ul className="divide-y">
            {recent.map((app) => (
              <li key={app.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    <Link to={`/applications/${app.id}/edit`} className="hover:underline underline-offset-4">
                      {app.role}
                    </Link>
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{app.company}</p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">{STATUS_LABELS[app.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  )
}
