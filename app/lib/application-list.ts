/**
 * Sorting and filtering for the applications list. The options live in the URL
 * (?sort=score&dir=asc&tailored=yes), so a view can be bookmarked or reloaded.
 */

export const SORT_FIELDS = ["added", "title", "score"] as const
export type SortField = (typeof SORT_FIELDS)[number]
export type SortDir = "asc" | "desc"

export const TAILORED_FILTERS = ["all", "yes", "no"] as const
export type TailoredFilter = (typeof TAILORED_FILTERS)[number]

export type ListOptions = { sort: SortField; dir: SortDir; tailored: TailoredFilter }

/** Newest first, best match first; titles A to Z. */
export function defaultDir(sort: SortField): SortDir {
  return sort === "title" ? "asc" : "desc"
}

export function parseListOptions(params: URLSearchParams): ListOptions {
  const sortParam = params.get("sort")
  const sort = SORT_FIELDS.includes(sortParam as SortField) ? (sortParam as SortField) : "added"
  const dirParam = params.get("dir")
  const dir = dirParam === "asc" || dirParam === "desc" ? dirParam : defaultDir(sort)
  const tailoredParam = params.get("tailored")
  const tailored = TAILORED_FILTERS.includes(tailoredParam as TailoredFilter)
    ? (tailoredParam as TailoredFilter)
    : "all"
  return { sort, dir, tailored }
}

/** Whether any option differs from the default view. */
export function isFiltered(options: ListOptions): boolean {
  return options.tailored !== "all"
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
 * Filters by tailored, then sorts. Applications without a score (no job
 * description, or no profile yet) stay last whichever way you sort by score.
 * Ties fall back to newest first.
 */
export function applyListOptions<T extends Sortable>(apps: T[], { sort, dir, tailored }: ListOptions): T[] {
  const kept = tailored === "all" ? apps : apps.filter((app) => app.tailored === (tailored === "yes"))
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
