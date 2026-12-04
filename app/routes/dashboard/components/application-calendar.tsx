import { createContext, use, useMemo, useState } from "react"
import { Link } from "react-router"
import type { DayButtonProps } from "react-day-picker"

import { Calendar, CalendarDayButton } from "~/components/ui/calendar"
import { STATUS_LABELS, type ApplicationStatus } from "~/lib/application-status"
import { localDayKey } from "~/lib/format-date"

export type CalendarEntry = {
  id: number
  company: string
  role: string
  status: ApplicationStatus
  archived: boolean
  /** The local day the application was added, as "YYYY-MM-DD". */
  day: string
}

/** "2026-12-02" back to a Date at local midnight. */
function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

/** How many applications were added on each day, keyed "YYYY-MM-DD". */
const DayCounts = createContext<Map<string, number>>(new Map())

/** The day's number with one dot under it per application (up to three). */
function DayButton({ children, ...props }: DayButtonProps) {
  const count = use(DayCounts).get(localDayKey(props.day.date)) ?? 0
  return (
    <CalendarDayButton {...props}>
      {children}
      {count > 0 && (
        <span aria-hidden className="flex gap-0.5 opacity-100!">
          {Array.from({ length: Math.min(count, 3) }, (_, i) => (
            <span
              key={i}
              className="size-1 rounded-full bg-primary group-data-[selected=true]/day:bg-primary-foreground"
            />
          ))}
        </span>
      )}
    </CalendarDayButton>
  )
}

/**
 * A month calendar that marks the days applications were added, with the
 * selected day's applications listed beside it.
 */
export function ApplicationCalendar({ entries }: { entries: CalendarEntry[] }) {
  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>()
    for (const e of entries) map.set(e.day, [...(map.get(e.day) ?? []), e])
    return map
  }, [entries])
  const counts = useMemo(() => new Map([...byDay].map(([day, list]) => [day, list.length])), [byDay])
  const activeDays = useMemo(() => [...byDay.keys()].map(fromDayKey), [byDay])

  const [month, setMonth] = useState(() => new Date())
  const [selected, setSelected] = useState<Date | undefined>(() => new Date())

  const monthPrefix = localDayKey(month).slice(0, 7)
  const monthCount = entries.filter((e) => e.day.startsWith(monthPrefix)).length
  const selectedEntries = selected ? (byDay.get(localDayKey(selected)) ?? []) : []

  return (
    <section className="rounded-xl border">
      <div className="flex items-center justify-between border-b p-4">
        <h2 className="font-medium">Application calendar</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {monthCount} {monthCount === 1 ? "application" : "applications"} in{" "}
          {month.toLocaleDateString("en-US", { month: "long" })}
        </p>
      </div>
      <div className="flex flex-col gap-4 p-4 md:flex-row">
        <DayCounts value={counts}>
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
        </DayCounts>
        <div className="min-w-0 flex-1 md:border-s md:ps-4">
          <p className="mb-2 text-sm font-medium">
            {selected
              ? selected.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
              : "Pick a day"}
          </p>
          {selected && selectedEntries.length === 0 && (
            <p className="text-sm text-muted-foreground">No applications added this day.</p>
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
        </div>
      </div>
    </section>
  )
}
