import {
  IconArchive,
  IconArchiveOff,
  IconArrowsExchange,
  IconEdit,
  IconFileText,
  IconMail,
  IconMailPlus,
  IconPalette,
  IconPencil,
  IconPlus,
  IconRotate,
  IconTrash,
  IconWand,
} from "@tabler/icons-react"

import { describeEvent, type ApplicationEvent, type ApplicationEventKind } from "~/lib/application-history"
import { cn } from "~/lib/utils"

/** A history entry with its time already written out (in the loader, so server and browser agree). */
export type HistoryEntry = ApplicationEvent & { when: string }

/** The numbers at the top of the History tab: the dates that matter and how long things took. */
export type HistorySummary = {
  added: string
  sent: string | null
  heardBack: string | null
  /** Days from sending (or starting) to the response, once there is one. */
  daysToResponse: number | null
  /** Days since it was sent, while still Pending. */
  daysWaiting: number | null
}

const ICONS: Record<ApplicationEventKind, typeof IconPlus> = {
  created: IconPlus,
  status: IconArrowsExchange,
  archived: IconArchive,
  unarchived: IconArchiveOff,
  details: IconEdit,
  "resume-tailored": IconWand,
  "resume-edited": IconPencil,
  "resume-reset": IconRotate,
  template: IconPalette,
  "cover-letter-started": IconMailPlus,
  "cover-letter-written": IconMail,
  "cover-letter-edited": IconFileText,
  "cover-letter-cleared": IconTrash,
}

/** Status changes and archiving stand out: they're the milestones. */
const MILESTONES = new Set<ApplicationEventKind>(["created", "status", "archived", "unarchived"])

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`

/**
 * The History tab: what happened to the application and when, newest first, under a
 * summary of its key dates. Every change is recorded as it's saved, from the app,
 * an agent or Claude's tools.
 */
export function ApplicationHistory({ entries, summary }: { entries: HistoryEntry[]; summary: HistorySummary }) {
  const stats: [string, string, string?][] = [
    ["Added", summary.added],
    ["Sent", summary.sent ?? "Not yet"],
    [
      "Heard back",
      summary.heardBack ?? "Not yet",
      summary.daysToResponse !== null
        ? `after ${days(summary.daysToResponse)}`
        : summary.daysWaiting !== null
          ? `waiting ${days(summary.daysWaiting)}`
          : undefined,
    ],
  ]

  return (
    <div className="flex max-w-3xl flex-col gap-6 xl:h-full xl:overflow-y-auto xl:pr-3">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map(([label, value, note]) => (
          <div key={label} className="rounded-xl border p-4">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
            <dd className="mt-1 font-semibold">{value}</dd>
            {note && <dd className="text-sm text-muted-foreground">{note}</dd>}
          </div>
        ))}
      </dl>

      <section aria-labelledby="history-title" className="flex flex-col gap-3">
        <h2 id="history-title" className="font-semibold">
          History
        </h2>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing recorded yet.</p>
        ) : (
          <ol className="relative flex flex-col gap-4 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-px before:bg-border">
            {entries.map((entry) => {
              const Icon = ICONS[entry.kind]
              const milestone = MILESTONES.has(entry.kind)
              return (
                <li key={entry.id} className="relative flex items-start gap-3">
                  <span
                    className={cn(
                      "relative grid size-8 shrink-0 place-items-center rounded-full border bg-background",
                      milestone && "border-primary/40 bg-primary/10 text-primary",
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="pt-1">
                    <p className={cn("text-sm", milestone && "font-medium")}>{describeEvent(entry)}</p>
                    <p className="text-xs text-muted-foreground">
                      <time dateTime={entry.at}>{entry.when}</time>
                      {entry.inferred && " · from the dates on the application"}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
