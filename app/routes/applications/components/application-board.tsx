import { useState, type CSSProperties, type DragEvent } from "react"
import { Link, useFetchers, useSubmit } from "react-router"
import { IconArrowsMove, IconGripVertical, IconPlus } from "@tabler/icons-react"

import { AddApplicationDialog } from "~/components/add-application-dialog"
import { JobMatchBadge } from "~/routes/applications/components/job-match"
import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from "~/lib/application-status"
import type { JobMatch } from "~/lib/job-match"
import { cn } from "~/lib/utils"

export type BoardApplication = {
  id: number
  role: string
  company: string
  jobUrl: string | null
  status: ApplicationStatus
  createdAt: string
  added: string
  tailored: boolean
  match: JobMatch | null
}

/** The drag payload's type, so drops of anything else (text, files) are ignored. */
const DRAG_TYPE = "application/x-anvil-application"

/**
 * Every application in one column per status. Drag a card to another column
 * (or use its "Move" menu, from the keyboard or a touch screen) to change its
 * status. The move shows at once and is saved in the background. Every column
 * ends with "Add application", which adds one straight into that status.
 */
export function ApplicationBoard({ applications }: { applications: BoardApplication[] }) {
  const submit = useSubmit()
  const fetchers = useFetchers()
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<ApplicationStatus | null>(null)

  // Moves still being saved: show them where they're going, not where they were.
  const pending = new Map<number, ApplicationStatus>()
  for (const fetcher of fetchers) {
    const form = fetcher.formData
    if (form?.get("intent") !== "status") continue
    pending.set(Number(form.get("id")), form.get("status") as ApplicationStatus)
  }
  const statusOf = (app: BoardApplication) => pending.get(app.id) ?? app.status

  const move = (id: number, status: ApplicationStatus) => {
    const app = applications.find((a) => a.id === id)
    if (!app || statusOf(app) === status) return
    submit(
      { intent: "status", id, status },
      // One fetcher per application: a second move of the same card replaces the first.
      { method: "post", navigate: false, fetcherKey: `application-status-${id}` },
    )
  }

  const onDrop = (status: ApplicationStatus) => (e: DragEvent) => {
    e.preventDefault()
    const id = Number(e.dataTransfer.getData(DRAG_TYPE))
    setOver(null)
    setDragging(null)
    if (id) move(id, status)
  }

  return (
    <div
      className="grid divide-y overflow-hidden rounded-xl border bg-muted/30 md:grid-cols-[repeat(var(--columns),minmax(0,1fr))] md:divide-x md:divide-y-0"
      style={{ "--columns": APPLICATION_STATUSES.length } as CSSProperties}
    >
      {APPLICATION_STATUSES.map((status) => {
        const cards = applications.filter((app) => statusOf(app) === status)
        const isTarget = over === status && dragging !== null
        return (
          <section
            key={status}
            aria-label={`${STATUS_LABELS[status]}, ${cards.length} ${cards.length === 1 ? "application" : "applications"}`}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
              e.preventDefault()
              e.dataTransfer.dropEffect = "move"
              if (over !== status) setOver(status)
            }}
            onDragLeave={(e) => {
              // Leaving for a card inside the column isn't leaving the column.
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null)
            }}
            onDrop={onDrop(status)}
            className={cn(
              "flex min-h-40 flex-col transition-colors",
              isTarget && "bg-primary/5 inset-ring-2 inset-ring-primary/40",
            )}
          >
            <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
              <h2 className="text-sm font-medium">{STATUS_LABELS[status]}</h2>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                {cards.length}
              </span>
            </header>
            <ul className="flex flex-1 flex-col gap-2 px-2 pb-2">
              {cards.map((app) => (
                <BoardCard
                  key={app.id}
                  app={app}
                  status={status}
                  dragging={dragging === app.id}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DRAG_TYPE, String(app.id))
                    e.dataTransfer.effectAllowed = "move"
                    setDragging(app.id)
                  }}
                  onDragEnd={() => {
                    setDragging(null)
                    setOver(null)
                  }}
                  onMove={(to) => move(app.id, to)}
                />
              ))}
              {cards.length === 0 && dragging !== null ? (
                <li
                  className={cn(
                    "flex flex-1 items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground",
                    isTarget && "border-primary text-foreground",
                  )}
                >
                  Drop here
                </li>
              ) : (
                <li className={cn("flex", cards.length === 0 && "flex-1")}>
                  <AddApplicationDialog
                    status={status}
                    trigger={
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Add application to ${STATUS_LABELS[status]}`}
                        className="h-auto min-h-9 w-full flex-1 rounded-lg border border-dashed text-muted-foreground hover:text-foreground"
                      >
                        <IconPlus />
                        Add application
                      </Button>
                    }
                  />
                </li>
              )}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function BoardCard({
  app,
  status,
  dragging,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  app: BoardApplication
  status: ApplicationStatus
  dragging: boolean
  onDragStart: (e: DragEvent) => void
  onDragEnd: () => void
  onMove: (status: ApplicationStatus) => void
}) {
  return (
    <li
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group flex cursor-grab gap-1 rounded-lg border bg-card p-3 text-card-foreground shadow-xs active:cursor-grabbing",
        dragging && "opacity-40",
      )}
    >
      <IconGripVertical aria-hidden className="-ms-1 mt-0.5 size-4 shrink-0 text-muted-foreground/60" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            {/*
              The clamp is on the line, the link is inline inside it: only the title's own text
              is the link, not the empty space beside it. Not draggable itself, so dragging the
              title moves the card instead of the link.
            */}
            <p className="line-clamp-2 font-medium">
              <Link
                to={`/applications/${app.id}/edit`}
                draggable={false}
                className="underline-offset-4 hover:underline"
              >
                {app.role}
              </Link>
            </p>
            <p className="flex min-w-0 items-baseline gap-1 text-sm text-muted-foreground">
              <span className="min-w-0 truncate">
                {app.jobUrl ? (
                  <a href={app.jobUrl} target="_blank" rel="noreferrer" draggable={false} className="hover:underline">
                    {app.company}
                  </a>
                ) : (
                  app.company
                )}
              </span>
              <span aria-hidden>·</span>
              <time dateTime={app.createdAt} className="shrink-0 text-xs">
                Added {app.added}
              </time>
            </p>
          </div>
          <MoveMenu app={app} status={status} onMove={onMove} />
        </div>
        {(app.match || app.tailored) && (
          <div className="flex flex-wrap gap-1.5">
            {app.match && <JobMatchBadge match={app.match} />}
            {app.tailored && (
              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                Resume tailored
              </span>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

/** Moves a card without dragging: for the keyboard, screen readers and touch screens. */
function MoveMenu({
  app,
  status,
  onMove,
}: {
  app: BoardApplication
  status: ApplicationStatus
  onMove: (status: ApplicationStatus) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${app.role} at ${app.company}`}
            className="-me-1.5 -mt-1 shrink-0 text-muted-foreground"
          />
        }
      >
        <IconArrowsMove />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          {APPLICATION_STATUSES.filter((s) => s !== status).map((s) => (
            <DropdownMenuItem key={s} onClick={() => onMove(s)}>
              {STATUS_LABELS[s]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
