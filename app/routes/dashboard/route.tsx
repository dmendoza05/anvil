import { data, Link } from "react-router"
import type { Route } from "./+types/route"
import { IconPlus } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell/app-shell"
import { APPLICATION_STATUSES, STATUS_LABELS } from "~/lib/application-status"
import {
  getProfile,
  listApplications,
  listResumeActivity,
  markApplicationSent,
} from "~/lib/db/index.server"
import { AddApplicationDialog } from "~/components/add-application-dialog"
import { ApplicationCalendar, toCalendarEntry } from "~/components/application-calendar"
import { listTodos } from "~/lib/todos.server"
import { TodoList } from "./components/todo-list"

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
    // Which parts of the resume changed on which day.
    resumeActivity: listResumeActivity(),
    // What to do next: set up the resume, tailor, send, follow up.
    todos: listTodos(),
  }
}

/** The to-do list's "Mark as Pending": the application was sent. */
export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  if (form.get("intent") !== "mark-sent") return data({ error: "Unknown action." }, { status: 400 })
  if (!markApplicationSent(Number(form.get("id")))) {
    return data({ error: "That application isn't in progress anymore." }, { status: 404 })
  }
  return { error: null }
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { profileName, counts, recent, calendar, resumeActivity, todos } = loaderData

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

      {/* The calendar takes the room it needs for its side-by-side layout; the to-do list sits beside it on wide screens and below it on narrow ones. */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ApplicationCalendar entries={calendar} activity={resumeActivity} />
        <TodoList todos={todos} />
      </div>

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
