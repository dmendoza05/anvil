import { createContext, use, useMemo, useState } from "react"
import { Link, useRouteLoaderData } from "react-router"
import type { DayButtonProps } from "react-day-picker"

import { Calendar, CalendarDayButton } from "~/components/ui/calendar"
import { STATUS_LABELS, type ApplicationStatus } from "~/lib/application-status"
import { localDayKey } from "~/lib/format-date"
import { RESUME_ACTIVITY_PAGES, type ResumeActivitySection } from "~/lib/resume-activity"
import type { loader as rootLoader } from "~/root"

export type CalendarEntry = {
  id: number
  company: string
  role: string
  status: ApplicationStatus
  archived: boolean
  /** The local day the application was added, as "YYYY-MM-DD". */
  day: string
}

/**
 * An application as the calendar needs it, grouped by day in Anvil's timezone
 * (getTimeZone()). Run it in the loader, so the server and the browser agree.
 */
export function toCalendarEntry(timeZone: string) {
  return (app: Parameters<typeof calendarEntry>[0]) => calendarEntry(app, timeZone)
}

function calendarEntry(app: {
  id: number
  company: string
  role: string
  status: ApplicationStatus
  createdAt: string
  archivedAt: string | null
}, timeZone: string): CalendarEntry {
  return {
    id: app.id,
    company: app.company,
    role: app.role,
    status: app.status,
    archived: app.archivedAt !== null,
    day: localDayKey(new Date(app.createdAt), timeZone),
  }
}

/** A part of the master resume changed on a day, from listResumeActivity. */
export type ResumeActivityEntry = {
  /** The local day, as "YYYY-MM-DD". */
  day: string
  section: ResumeActivitySection
  /** How many saves changed the section that day. */
  edits: number
}

/** "2026-12-02" back to a Date at local midnight. */
function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

type DayMarks = { applications: number; resume: boolean }

/** What happened on each day, keyed "YYYY-MM-DD". */
const DayMarksContext = createContext<Map<string, DayMarks>>(new Map())

/**
 * The day's number with marks under it: a dot per application added (up to
 * three) and a ring if the master resume changed.
 */
function DayButton({ children, ...props }: DayButtonProps) {
  const marks = use(DayMarksContext).get(localDayKey(props.day.date))
  return (
    <CalendarDayButton {...props}>
      {children}
      {marks && (
        <span aria-hidden className="flex items-center gap-0.5 opacity-100!">
          {Array.from({ length: Math.min(marks.applications, 3) }, (_, i) => (
            <span
              key={i}
              className="size-1 rounded-full bg-primary group-data-[selected=true]/day:bg-primary-foreground"
            />
          ))}
          {marks.resume && (
            <span className="size-1.5 rounded-full border border-primary group-data-[selected=true]/day:border-primary-foreground" />
          )}
        </span>
      )}
    </CalendarDayButton>
  )
}

function groupByDay<T extends { day: string }>(items: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const item of items) map.set(item.day, [...(map.get(item.day) ?? []), item])
  return map
}

/**
 * A month calendar that marks the days applications were added, with the
 * selected day's applications listed beside it. Given `activity`, it also
 * marks and lists the days parts of the master resume changed.
 */
export function ApplicationCalendar({
  entries,
  activity,
}: {
  entries: CalendarEntry[]
  activity?: ResumeActivityEntry[]
}) {
  const byDay = useMemo(() => groupByDay(entries), [entries])
  const activityByDay = useMemo(() => groupByDay(activity ?? []), [activity])
  const marks = useMemo(() => {
    const map = new Map<string, DayMarks>()
    for (const [day, list] of byDay) map.set(day, { applications: list.length, resume: false })
    for (const day of activityByDay.keys()) map.set(day, { applications: map.get(day)?.applications ?? 0, resume: true })
    return map
  }, [byDay, activityByDay])
  const activeDays = useMemo(() => [...marks.keys()].map(fromDayKey), [marks])

  // Today in Anvil's timezone, as a local midnight like the picker's own dates.
  const timeZone = useRouteLoaderData<typeof rootLoader>("root")?.timeZone.effective
  const [month, setMonth] = useState(() => fromDayKey(localDayKey(new Date(), timeZone)))
  const [selected, setSelected] = useState<Date | undefined>(() => fromDayKey(localDayKey(new Date(), timeZone)))

  const monthPrefix = localDayKey(month).slice(0, 7)
  const monthCount = entries.filter((e) => e.day.startsWith(monthPrefix)).length
  const monthResumeDays = [...activityByDay.keys()].filter((day) => day.startsWith(monthPrefix)).length
  const selectedKey = selected ? localDayKey(selected) : undefined
  const selectedEntries = selectedKey ? (byDay.get(selectedKey) ?? []) : []
  const selectedActivity = selectedKey ? (activityByDay.get(selectedKey) ?? []) : []

  return (
    <section className="rounded-xl border">
      <div className="flex items-center justify-between border-b p-4">
        <h2 className="font-medium">{activity ? "Activity calendar" : "Application calendar"}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {monthCount} {monthCount === 1 ? "application" : "applications"}
          {activity && (
            <>
              {" "}
              · resume edited on {monthResumeDays} {monthResumeDays === 1 ? "day" : "days"}
            </>
          )}{" "}
          in {month.toLocaleDateString("en-US", { month: "long" })}
        </p>
      </div>
      <div className="flex flex-col gap-4 p-4 md:flex-row">
        <DayMarksContext value={marks}>
          <Calendar
            mode="single"
            month={month}
            onMonthChange={setMonth}
            selected={selected}
            onSelect={setSelected}
            modifiers={{ applied: activeDays }}
            modifiersClassNames={{ applied: "font-semibold" }}
            components={{ DayButton }}
            className="shrink-0 self-center rounded-lg p-0 [--cell-size:--spacing(10)] md:self-start"
          />
        </DayMarksContext>
        <div className="min-w-0 flex-1 md:border-s md:ps-4">
          <p className="mb-2 text-sm font-medium">
            {selected
              ? selected.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
              : "Pick a day"}
          </p>
          {selected && selectedEntries.length === 0 && selectedActivity.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {activity ? "No applications added or resume changes this day." : "No applications added this day."}
            </p>
          )}
          {selectedEntries.length > 0 && (
            <ul className="divide-y">
              {selectedEntries.map((app) => (
                <li key={app.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      <Link to={`/applications/${app.id}/edit`} className="hover:underline underline-offset-4">
                        {app.role}
                      </Link>
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {app.company}
                      {app.archived && " · archived"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">{STATUS_LABELS[app.status]}</span>
                </li>
              ))}
            </ul>
          )}
          {selectedActivity.length > 0 && (
            <>
              <p className="mt-3 mb-1 text-xs font-medium text-muted-foreground">Master resume</p>
              <ul className="divide-y">
                {selectedActivity.map(({ section, edits }) => (
                  <li key={section} className="flex items-center justify-between gap-3 py-2">
                    <Link
                      to={RESUME_ACTIVITY_PAGES[section].to}
                      className="truncate font-medium hover:underline underline-offset-4"
                    >
                      {RESUME_ACTIVITY_PAGES[section].label}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {edits} {edits === 1 ? "edit" : "edits"}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
