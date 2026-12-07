/**
 * Sorting and filtering for the applications list. The options live in the URL
 * (?sort=score&dir=asc&tailored=yes&q=react), so a view can be bookmarked or reloaded.
 */

export const SORT_FIELDS = ["added", "title", "score"] as const
export type SortField = (typeof SORT_FIELDS)[number]
export type SortDir = "asc" | "desc"

export const TAILORED_FILTERS = ["all", "yes", "no"] as const
export type TailoredFilter = (typeof TAILORED_FILTERS)[number]

/** Layouts for a status's applications: rows, or cards in a grid. */
export const LIST_LAYOUTS = ["list", "grid"] as const
export type ListLayout = (typeof LIST_LAYOUTS)[number]

/** The layout status pages open in until the user picks another in Settings. */
export const DEFAULT_LIST_LAYOUT: ListLayout = "list"

export function isListLayout(value: unknown): value is ListLayout {
  return LIST_LAYOUTS.includes(value as ListLayout)
}

export type ListOptions = {
  sort: SortField
  dir: SortDir
  tailored: TailoredFilter
  /** Search text, matched against the role and the company. Empty for none. */
  q: string
  layout: ListLayout
}

/** Newest first, best match first; titles A to Z. */
export function defaultDir(sort: SortField): SortDir {
  return sort === "title" ? "asc" : "desc"
}

/** `defaultLayout` is the user's preference, used when the URL doesn't name a layout. */
export function parseListOptions(params: URLSearchParams, defaultLayout = DEFAULT_LIST_LAYOUT): ListOptions {
  const sortParam = params.get("sort")
  const sort = SORT_FIELDS.includes(sortParam as SortField) ? (sortParam as SortField) : "added"
  const dirParam = params.get("dir")
  const dir = dirParam === "asc" || dirParam === "desc" ? dirParam : defaultDir(sort)
  const tailoredParam = params.get("tailored")
  const tailored = TAILORED_FILTERS.includes(tailoredParam as TailoredFilter)
    ? (tailoredParam as TailoredFilter)
    : "all"
  const q = (params.get("q") ?? "").trim().slice(0, 200)
  const layoutParam = params.get("layout")
  const layout = isListLayout(layoutParam) ? layoutParam : defaultLayout
  return { sort, dir, tailored, q, layout }
}

/** Whether any option differs from the default view. */
export function isFiltered(options: ListOptions): boolean {
  return options.tailored !== "all" || options.q !== ""
}

/** Lowercased, without accents, so "cafe" finds "Café". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

/** Whether every word of the search appears in the role or the company. */
function matchesSearch(app: Sortable, q: string): boolean {
  const haystack = fold(`${app.role} ${app.company}`)
  return fold(q).split(/\s+/).every((word) => haystack.includes(word))
}

type Sortable = {
  role: string
  company: string
  createdAt: string
  tailored: boolean
  match: { score: number } | null
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true })

/**
 * Filters by tailored and by the search, then sorts. Applications without a score (no job
 * description, or no profile yet) stay last whichever way you sort by score.
 * Ties fall back to newest first.
 */
export function applyListOptions<T extends Sortable>(apps: T[], { sort, dir, tailored, q }: ListOptions): T[] {
  const kept = apps.filter(
    (app) => (tailored === "all" || app.tailored === (tailored === "yes")) && (q === "" || matchesSearch(app, q)),
  )
  const sign = dir === "asc" ? 1 : -1
  const newestFirst = (a: T, b: T) => b.createdAt.localeCompare(a.createdAt)

  return [...kept].sort((a, b) => {
    let order = 0
    if (sort === "title") {
      order = sign * (collator.compare(a.role, b.role) || collator.compare(a.company, b.company))
    } else if (sort === "score") {
      if (!a.match || !b.match) {
        if (a.match !== b.match) return a.match ? -1 : 1
      } else {
        order = sign * (a.match.score - b.match.score)
      }
    } else {
      order = sign * a.createdAt.localeCompare(b.createdAt)
    }
    return order || newestFirst(a, b)
  })
}
