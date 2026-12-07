import { useEffect, useState, type ReactNode } from "react"
import { data, Link, redirect, useLoaderData, useSearchParams } from "react-router"
import type { Route } from "./+types/route"
import {
  IconArchive,
  IconLayoutGrid,
  IconList,
  IconPlus,
  IconSearch,
  IconSortAscending,
  IconSortDescending,
} from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell/app-shell"
import { AddApplicationDialog } from "~/components/add-application-dialog"
import { ApplicationCalendar, toCalendarEntry } from "~/components/application-calendar"
import { ApplicationBoard } from "~/routes/applications/components/application-board"
import { ApplicationListView } from "~/routes/applications/components/application-list-view"
import { ButtonGroup } from "~/components/ui/button-group"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs"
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
  type ListLayout,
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
  getStatusLayout,
  getTimeZone,
} from "~/lib/db/index.server"
import { formatDate } from "~/lib/format-date"
import { matchJob } from "~/lib/job-match"
import { jobPostingText } from "~/lib/job-posting"

const label = (view: View) => (view === "archived" ? "Archived" : STATUS_LABELS[view])

/**
 * What the page shows: one status (a tab, ?status=wip), or the archived
 * applications, which have their own page (/applications/archived). With
 * neither, it's the board: every status, a column each.
 */
type View = ApplicationStatus | "archived"

const isStatus = (value: string | null | undefined): value is ApplicationStatus =>
  APPLICATION_STATUSES.includes(value as ApplicationStatus)

/** The view for /applications/:status? and its ?status= tab. */
function parseView(param: string | undefined, url: URL): View | undefined {
  if (param === "archived") return "archived"
  // Statuses used to be pages (/applications/wip): send those links to the tab.
  if (isStatus(param)) {
    url.searchParams.set("status", param)
    throw redirect(`/applications?${url.searchParams}`)
  }
  if (param !== undefined) throw data("Not found", { status: 404 })
  const tab = url.searchParams.get("status")
  return isStatus(tab) ? tab : undefined
}

export function meta({ loaderData }: Route.MetaArgs) {
  const status = loaderData?.status
  return [{ title: `${status ? `${label(status)} job applications` : "Job Applications"} · Anvil` }]
}

export function loader({ params, request }: Route.LoaderArgs) {
  const url = new URL(request.url)
  const status = parseView(params.status, url)
  const board = status === undefined
  const profile = getProfile()
  const timeZone = getTimeZone()
  // Status pages open in the layout picked in Settings, unless the URL names one.
  const defaultLayout = getStatusLayout()
  const options = parseListOptions(url.searchParams, defaultLayout)
  const listed =
    status === "archived" ? listApplications(undefined, { archived: "only" }) : listApplications(status)
  // The posting's long parts stay on the server: the list only needs its score.
  const all = listed.map(({ resume, jobDescription, responsibilities, mustHaves, niceToHaves, ...app }) => {
    const posting = jobPostingText({ ...app, jobDescription, responsibilities, mustHaves, niceToHaves })
    // Score the tailored resume if there is one, otherwise the resume.
    const scored = resume ?? profile
    return {
      ...app,
      added: formatDate(app.createdAt, timeZone),
      archived: app.archivedAt ? formatDate(app.archivedAt, timeZone) : null,
      tailored: Boolean(resume),
      hasJobDescription: posting !== null,
      match: scored && posting ? matchJob(scored, posting) : null,
    }
  })
  const applications = applyListOptions(all, options)
  // Set by the add-application page, to open the new application's breakdown.
  const opened = Number(url.searchParams.get("match")) || null
  // Picked here, not in the page, so the server and the browser show the same one.
  const subheader =
    status === undefined
      ? all.length > 0
        ? "Drag an application to another column to change its status."
        : "The jobs you're applying to."
      : status === "archived"
        ? "Applications you've put away. Their details and tailored resumes are kept."
        : statusMessage(status)
  return {
    status,
    board,
    subheader,
    applications,
    total: all.length,
    options,
    defaultLayout,
    hasProfile: Boolean(profile),
    opened,
    // The calendar follows the status tab, but not the sort or the tailored filter.
    calendar: listed.map(toCalendarEntry),
  }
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
  const { status, board, subheader, applications, total, options, hasProfile, opened, calendar } = loaderData
  const [, setSearchParams] = useSearchParams()
  // Switching tabs keeps sort, filter, search and layout (but not the one-off ?match=).
  // "All" is the board, which has a column per status.
  const showTab = (tab: string) =>
    setSearchParams(
      (params) => {
        params.delete("match")
        if (isStatus(tab)) params.set("status", tab)
        else params.delete("status")
        return params
      },
      { preventScrollReset: true },
    )

  const archivedLink = (
    <Button variant="ghost" size="sm" className="shrink-0" nativeButton={false} render={<Link to="/applications/archived" />}>
      <IconArchive />
      Archived
    </Button>
  )

  const empty =
    total === 0 ? (
      <EmptyState
        message={
          status === "archived"
            ? "No archived applications. Archive one from its page to tidy up the list without deleting it."
            : status
              ? `No ${label(status)} applications.`
              : "No applications yet."
        }
        action={!status && <AddApplicationDialog trigger={<Button variant="outline">Add your first application</Button>} />}
      />
    ) : applications.length === 0 ? (
      <EmptyState
        message={options.q ? `No applications match “${options.q}”.` : "No applications match this filter."}
        action={<ClearFilterButton />}
      />
    ) : null

  const error = actionData?.error && (
    <p role="alert" className="text-sm text-destructive">
      {actionData.error}
    </p>
  )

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
        <AddApplicationDialog
          trigger={
            <Button>
              <IconPlus />
              Add application
            </Button>
          }
        />
      </header>

      {board ? (
        <>
          <ListToolbar options={options} shown={applications.length} total={total}>
            {archivedLink}
          </ListToolbar>
          {error}
          {/* Wide screens: the board, with the calendar in a column beside it. */}
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            {/* With no applications yet, the board is the empty state: each column has its own "Add application". */}
            {(total === 0 ? null : empty) ?? <ApplicationBoard applications={applications} />}
            <ApplicationCalendar entries={calendar} />
          </div>
        </>
      ) : (
        <>
          {status !== "archived" && (
            <div className="flex items-center justify-between gap-4 border-b">
              <Tabs value={status ?? "all"} onValueChange={(tab) => showTab(String(tab))} className="min-w-0">
                <TabsList variant="line" aria-label="Filter by status" className="max-w-full overflow-x-auto [scrollbar-width:none]">
                  <TabsTrigger value="all">All</TabsTrigger>
                  {APPLICATION_STATUSES.map((s) => (
                    <TabsTrigger key={s} value={s}>
                      {label(s)}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <div className="mb-1">{archivedLink}</div>
            </div>
          )}
          <ListToolbar options={options} shown={applications.length} total={total}>
            <LayoutToggle layout={options.layout} />
          </ListToolbar>
          {error}
          {empty ?? (
            <ApplicationListView
              applications={applications}
              layout={options.layout}
              hasProfile={hasProfile}
              opened={opened}
            />
          )}
        </>
      )}
    </AppShell>
  )
}

function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-xl border p-10 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      {action}
    </section>
  )
}

const SORT_LABELS: Record<SortField, string> = { added: "Date added", title: "Title", score: "Match score" }
const TAILORED_LABELS: Record<TailoredFilter, string> = { all: "All resumes", yes: "Tailored", no: "Not tailored" }

/**
 * Puts list options in the URL, leaving out defaults so plain /applications stays plain.
 * The layout's default is the user's preference: picking it drops ?layout=.
 */
function useSetListOption() {
  const [, setSearchParams] = useSearchParams()
  const { defaultLayout } = useLoaderData<typeof loader>()
  return (patch: Partial<ListOptions>, { replace = false } = {}) =>
    setSearchParams(
      (params) => {
        const next = { ...parseListOptions(params, defaultLayout), ...patch }
        // A new sort field starts in its natural direction.
        if (patch.sort && !patch.dir) next.dir = defaultDir(patch.sort)
        params.delete("match")
        const set = (key: string, value: string, fallback: string) =>
          value === fallback ? params.delete(key) : params.set(key, value)
        set("sort", next.sort, "added")
        set("dir", next.dir, defaultDir(next.sort))
        set("tailored", next.tailored, "all")
        set("q", next.q, "")
        set("layout", next.layout, defaultLayout)
        return params
      },
      { preventScrollReset: true, replace },
    )
}

function ClearFilterButton() {
  const setOption = useSetListOption()
  return (
    <Button variant="outline" size="sm" onClick={() => setOption({ tailored: "all", q: "" })}>
      Clear filters
    </Button>
  )
}

/**
 * Searches role and company as you type. The URL catches up once typing
 * pauses, replacing its history entry, so Back doesn't step through every letter.
 */
function SearchField({ value }: { value: string }) {
  const setOption = useSetListOption()
  const [text, setText] = useState(value)
  // Follow the URL when it changes from elsewhere (Back, "Clear filters").
  const [synced, setSynced] = useState(value)
  if (value !== synced) {
    setSynced(value)
    if (text.trim() !== value) setText(value)
  }

  useEffect(() => {
    if (text.trim() === value) return
    const timer = setTimeout(() => setOption({ q: text.trim() }, { replace: true }), 250)
    return () => clearTimeout(timer)
  }, [text, value])

  return (
    <div className="relative w-full sm:w-64">
      <IconSearch aria-hidden className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && text) {
            e.preventDefault()
            setText("")
          }
        }}
        placeholder="Search role or company"
        aria-label="Search applications by role or company"
        className="h-8 ps-8"
      />
    </div>
  )
}

/** Rows or cards, for a status's applications. */
function LayoutToggle({ layout }: { layout: ListLayout }) {
  const setOption = useSetListOption()
  return (
    <ButtonGroup aria-label="Layout">
      <Button
        variant={layout === "list" ? "secondary" : "outline"}
        size="sm"
        aria-pressed={layout === "list"}
        onClick={() => setOption({ layout: "list" })}
      >
        <IconList />
        List
      </Button>
      <Button
        variant={layout === "grid" ? "secondary" : "outline"}
        size="sm"
        aria-pressed={layout === "grid"}
        onClick={() => setOption({ layout: "grid" })}
      >
        <IconLayoutGrid />
        Grid
      </Button>
    </ButtonGroup>
  )
}

/** Search, sort field and direction, and the tailored filter; `children` go at the end of the row. */
function ListToolbar({
  options,
  shown,
  total,
  children,
}: {
  options: ListOptions
  shown: number
  total: number
  children?: ReactNode
}) {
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
      <SearchField value={options.q} />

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

      {children && <div className="ms-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}
