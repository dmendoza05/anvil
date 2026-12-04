import type { JobMatch, Keyword, MatchedKeyword } from "~/lib/job-match"

const BAND = {
  strong: { label: "Strong match", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" },
  good: { label: "Good match", className: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300" },
  fair: { label: "Fair match", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" },
  low: { label: "Low match", className: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300" },
} as const

/** The score as a small pill, e.g. "72% · Good match". */
export function JobMatchBadge({ match }: { match: JobMatch }) {
  const band = BAND[match.band]
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${band.className}`}
      title="Keyword match between your resume and the job description"
    >
      {match.score}% · {band.label}
    </span>
  )
}

/**
 * The keywords behind the score: what the resume covers, what it's missing,
 * and what it lists under Skills without showing in any role.
 */
export function JobMatchDetails({
  match,
  against,
  open,
}: {
  match: JobMatch
  /** Which resume was scored. */
  against: "tailored" | "profile"
  open?: boolean
}) {
  const skillsOnly = match.matched.filter((k) => k.skillsOnly)
  return (
    <details open={open} className="group basis-full rounded-lg bg-muted/40 text-sm">
      <summary className="cursor-pointer select-none px-3 py-2 text-muted-foreground hover:text-foreground">
        Keyword match: {match.matched.length} of {match.matched.length + match.missing.length} keywords from the
        posting, against your {against === "tailored" ? "tailored resume" : "master resume"}
      </summary>
      <div className="flex flex-col gap-3 px-3 pb-3">
        {match.missing.length > 0 && (
          <KeywordList title="Missing from your resume" keywords={match.missing} tone="missing" />
        )}
        {match.matched.length > 0 && <KeywordList title="On your resume" keywords={match.matched} tone="matched" />}
        {skillsOnly.length > 0 && (
          <p className="text-muted-foreground">
            Only in your Skills list: {skillsOnly.map((k) => k.term).join(", ")}. Recruiters trust a skill more when a
            bullet shows where you used it.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Recruiters search an ATS by keywords like these, and some systems rank applicants by how many they share
          with the posting. Most don't reject anyone automatically, so use this to find gaps. Add a missing keyword
          only where it's true of your experience. Keywords from nice-to-have sections count half.
        </p>
      </div>
    </details>
  )
}

function KeywordList({
  title,
  keywords,
  tone,
}: {
  title: string
  keywords: (Keyword | MatchedKeyword)[]
  tone: "matched" | "missing"
}) {
  return (
    <div>
      <p className="mb-1.5 font-medium">{title}</p>
      <ul className="flex flex-wrap gap-1.5">
        {keywords.map((k) => (
          <li
            key={k.term}
            className={`rounded-md border px-2 py-0.5 text-xs ${
              tone === "missing" ? "border-dashed text-foreground" : "bg-background text-muted-foreground"
            }`}
          >
            {k.term}
            {k.importance === "preferred" && <span className="text-muted-foreground"> · nice to have</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The master resume's score next to the tailored one's, with the change in percentage points. */
export function JobMatchComparison({ before, after }: { before: JobMatch; after: JobMatch }) {
  const delta = after.score - before.score
  const total = (m: JobMatch) => m.matched.length + m.missing.length
  return (
    <section
      aria-label="Keyword match, before and after"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border p-4 text-sm"
    >
      <h2 className="font-semibold">Keyword match</h2>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Before</span>
        <JobMatchBadge match={before} />
        <span aria-hidden className="text-muted-foreground">
          →
        </span>
        <span className="text-muted-foreground">After</span>
        <JobMatchBadge match={after} />
      </div>
      <span
        className={`font-medium tabular-nums ${
          delta > 0
            ? "text-emerald-700 dark:text-emerald-400"
            : delta < 0
              ? "text-red-700 dark:text-red-400"
              : "text-muted-foreground"
        }`}
      >
        {delta === 0 ? "No change" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} points`}
      </span>
      <span className="text-muted-foreground tabular-nums sm:ml-auto">
        {total(before) === total(after)
          ? `${before.matched.length} → ${after.matched.length} of ${total(after)} keywords`
          : `${before.matched.length} of ${total(before)} → ${after.matched.length} of ${total(after)} keywords`}
      </span>
    </section>
  )
}
