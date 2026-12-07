import { useState } from "react"
import { Link, useFetcher } from "react-router"
import {
  IconChecks,
  IconChevronRight,
  IconMailForward,
  IconSend,
  IconStar,
  IconUserCircle,
  type Icon,
} from "@tabler/icons-react"

import type { Todo, TodoKind } from "~/lib/todos.server"
import { Button } from "~/components/ui/button"
import { cn } from "~/lib/utils"

const ICONS: Record<TodoKind, Icon> = {
  resume: IconUserCircle,
  send: IconSend,
  "follow-up": IconMailForward,
  skills: IconStar,
}

/** How many show before "Show all". */
const COLLAPSED = 5

/** The dashboard's "Next steps": each item links to the page where it gets done. */
export function TodoList({ todos }: { todos: Todo[] }) {
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? todos : todos.slice(0, COLLAPSED)
  const hidden = todos.length - shown.length

  return (
    <section className="rounded-xl border">
      <div className="flex items-center justify-between gap-3 border-b p-4">
        <h2 className="font-medium">Next steps</h2>
        {todos.length > 0 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{todos.length}</span>
        )}
      </div>

      {todos.length === 0 ? (
        <div className="flex flex-col items-center gap-1 p-6 text-center">
          <IconChecks aria-hidden className="size-6 text-emerald-600" />
          <p className="font-medium">You're all caught up</p>
          <p className="text-sm text-muted-foreground">
            Nothing to send or follow up on. A good time to find the next job to apply to.
          </p>
        </div>
      ) : (
        <ul className="divide-y">
          {shown.map((todo) => (
            <TodoItem key={todo.id} todo={todo} />
          ))}
        </ul>
      )}

      {(hidden > 0 || expanded) && todos.length > COLLAPSED && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="w-full border-t p-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {expanded ? "Show fewer" : `Show ${hidden} more`}
        </button>
      )}
    </section>
  )
}

function TodoItem({ todo }: { todo: Todo }) {
  const Icon = ICONS[todo.kind]
  const fetcher = useFetcher<{ error: string | null }>()
  const marking = fetcher.state !== "idle"

  return (
    <li className={cn("flex items-start gap-3 transition-colors hover:bg-muted/50", marking && "opacity-60")}>
      <Link
        to={todo.href}
        className="group flex min-w-0 flex-1 items-start gap-3 py-3 ps-4 outline-none focus-visible:bg-muted/50"
      >
        <Icon
          aria-hidden
          className={cn(
            "mt-0.5 size-5 shrink-0",
            todo.urgent ? "text-amber-600 dark:text-amber-500" : "text-muted-foreground",
          )}
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {todo.title}
            {todo.urgent && <span className="sr-only"> (urgent)</span>}
          </p>
          <p className="text-sm text-muted-foreground">{todo.detail}</p>
          {fetcher.data?.error && <p className="mt-1 text-sm text-destructive">{fetcher.data.error}</p>}
        </div>
        {todo.markSent === undefined && (
          <IconChevronRight
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          />
        )}
      </Link>
      {todo.markSent === undefined ? (
        <span className="w-4 shrink-0" />
      ) : (
        <fetcher.Form method="post" className="shrink-0 py-2.5 pe-4">
          <input type="hidden" name="intent" value="mark-sent" />
          <input type="hidden" name="id" value={todo.markSent} />
          <Button type="submit" size="sm" variant="outline" disabled={marking}>
            {marking ? "Marking…" : "Mark as Pending"}
          </Button>
        </fetcher.Form>
      )}
    </li>
  )
}
