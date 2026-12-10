import { useState } from "react"
import { IconAlertTriangle, IconBulb } from "@tabler/icons-react"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { Button } from "~/components/ui/button"
import type { Finding } from "~/lib/resume-check"

// A card's check findings, as on the Resume page: amber for issues (to fix), sky for
// recommendations. The Cover letter page uses it for its achievements.

export const isIssue = (f: Finding) => f.severity === "fix"
const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`

export function countsText(findings: Finding[]) {
  const issues = findings.filter(isIssue).length
  const recommendations = findings.length - issues
  return [issues > 0 && plural(issues, "issue"), recommendations > 0 && plural(recommendations, "recommendation")]
    .filter(Boolean)
    .join(" · ")
}

/** How many findings a section's alert lists before "Show all". */
const SHOWN = 3

/**
 * The findings in one section, at the top of its card: issues first, then recommendations, each
 * with where in the section it is. Long lists show the first few. `grouped` lists each place
 * once, with its findings under it (the Cover letter page's achievements); "Show all" then
 * counts places.
 */
export function SectionFindings({
  findings,
  grouped = false,
  className,
}: {
  findings: Finding[]
  grouped?: boolean
  className?: string
}) {
  const [all, setAll] = useState(false)
  if (findings.length === 0) return null
  const ordered = [...findings.filter(isIssue), ...findings.filter((f) => !isIssue(f))]
  // The section is the card's own title: show only where inside it.
  const placeOf = (f: Finding) => f.where.split(" · ").slice(1).join(" · ")
  const groups: [string, Finding[]][] = []
  for (const f of ordered) {
    const same = grouped ? groups.find(([where]) => where === placeOf(f)) : undefined
    if (same) same[1].push(f)
    else groups.push([placeOf(f), [f]])
  }
  const shown = all ? groups : groups.slice(0, SHOWN)
  const hasIssues = ordered.some(isIssue)
  const Icon = hasIssues ? IconAlertTriangle : IconBulb

  return (
    <Alert
      role="note"
      className={cn(hasIssues ? "border-amber-500/40 bg-amber-500/5" : "border-sky-500/40 bg-sky-500/5", className)}
    >
      <Icon className={hasIssues ? "text-amber-600 dark:text-amber-500" : "text-sky-600 dark:text-sky-500"} />
      <AlertTitle className="tabular-nums">{countsText(findings)}</AlertTitle>
      <AlertDescription>
        {/* The stock description spaces out its paragraphs; a finding's lines belong together. */}
        <ul className={cn("mt-1 flex flex-col [&_p]:mb-0!", grouped ? "gap-3" : "gap-2")}>
          {shown.map(([where, list], i) =>
            grouped ? (
              <li key={i} className="flex flex-col gap-1">
                {where && <p className="text-xs font-medium">{where}</p>}
                <ul className="flex flex-col gap-1">
                  {list.map((f, j) => (
                    <li key={j}>
                      <FindingLine finding={f} />
                    </li>
                  ))}
                </ul>
              </li>
            ) : (
              <li key={i}>
                <FindingLine finding={list[0]} where={where} />
              </li>
            ),
          )}
        </ul>
        {groups.length > SHOWN && (
          <Button variant="link" size="sm" className="mt-1 h-auto px-0" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : `Show all ${groups.length}`}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )
}

/** One finding: a dot in its color, where it is (unless grouped under it), the message and the text it's about. */
function FindingLine({ finding: f, where }: { finding: Finding; where?: string }) {
  return (
    <div className="flex gap-2">
      <span
        aria-hidden
        className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", isIssue(f) ? "bg-amber-500" : "bg-sky-500")}
      />
      <div className="min-w-0">
        {where && <p className="text-xs">{where}</p>}
        <p className="text-foreground">
          <span className="sr-only">{isIssue(f) ? "Issue: " : "Recommendation: "}</span>
          {f.message}
        </p>
        {f.excerpt && <p className="truncate text-xs italic">“{f.excerpt}”</p>}
      </div>
    </div>
  )
}
