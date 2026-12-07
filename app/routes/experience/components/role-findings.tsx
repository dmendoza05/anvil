import { IconAlertTriangle, IconBulb } from "@tabler/icons-react"
import { cn } from "cn"

import type { Finding } from "~/lib/resume-check"

// A role's diagnostics (app/lib/resume-check.ts) on the Experience page, in
// the Resume page's colors: amber for issues (to fix), sky for recommendations.

const isIssue = (f: Finding) => f.severity === "fix"

/** Issues first, then recommendations. */
const ordered = (findings: Finding[]) => [...findings.filter(isIssue), ...findings.filter((f) => !isIssue(f))]

/** How many issues and recommendations a role has, for its header. A <span>: it sits inside the header's button. */
export function FindingCounts({ findings, className }: { findings: Finding[]; className?: string }) {
  const issues = findings.filter(isIssue).length
  const recommendations = findings.length - issues
  if (findings.length === 0) return null
  return (
    <span className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums", className)}>
      {issues > 0 && (
        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-500">
          <IconAlertTriangle className="size-3.5" />
          {issues} {issues === 1 ? "issue" : "issues"}
        </span>
      )}
      {recommendations > 0 && (
        <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-500">
          <IconBulb className="size-3.5" />
          {recommendations} {recommendations === 1 ? "recommendation" : "recommendations"}
        </span>
      )}
    </span>
  )
}

/** Findings as short lines, each with a dot in its severity's color. */
export function FindingLines({ findings, className }: { findings: Finding[]; className?: string }) {
  if (findings.length === 0) return null
  return (
    <ul className={cn("flex flex-col gap-1 text-xs", className)}>
      {ordered(findings).map((f, i) => (
        <li key={i} className="flex gap-2">
          <span aria-hidden className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", isIssue(f) ? "bg-amber-500" : "bg-sky-500")} />
          <span className={isIssue(f) ? "text-foreground" : "text-muted-foreground"}>
            <span className="sr-only">{isIssue(f) ? "Issue: " : "Recommendation: "}</span>
            {f.message}
          </span>
        </li>
      ))}
    </ul>
  )
}
