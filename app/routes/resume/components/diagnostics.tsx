import { useEffect } from "react"
import { Form, useLocation, useNavigation } from "react-router"
import {
  IconAlertTriangle,
  IconBulb,
  IconChevronRight,
  IconMessageCircle,
  IconRefresh,
  IconStethoscope,
} from "@tabler/icons-react"

import { openClaudeChat, useClaudeChatAvailable } from "~/components/app-shell/claude-chat"
import { Button } from "~/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "~/components/ui/collapsible"
import { usePersistentOpen } from "~/lib/open-state"
import type { Finding } from "~/lib/resume-check"

/** Typed into the chat for the user to send; the chat already follows the resume-builder skill. */
const IMPROVE_MESSAGE =
  "Help me work through the issues and recommendations in my resume's Diagnostics. Start with the changes that would help most, ask me for anything you need to know, and show me the before and after before you save anything."

/**
 * The master resume's diagnostics: the resume-builder skill's checklist
 * (app/lib/resume-check.ts), split into issues (to fix) and recommendations.
 * Collapsible; the sidebar links to each list by its id, which opens it.
 */
export function Diagnostics({ findings }: { findings: Finding[] }) {
  const issues = findings.filter((f) => f.severity === "fix")
  const recommendations = findings.filter((f) => f.severity !== "fix")
  const [open, setOpen] = usePersistentOpen("resume:diagnostics")
  const chat = useClaudeChatAvailable()

  // A sidebar link to #issues or #recommendations opens the panel if it's closed, then scrolls
  // to the list once it's back on the page.
  const { hash, key } = useLocation()
  useEffect(() => {
    const id = hash.slice(1)
    if (id !== "issues" && id !== "recommendations") return
    setOpen(true)
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }))
    return () => cancelAnimationFrame(frame)
  }, [hash, key])

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      render={<aside aria-labelledby="diagnostics" className="flex scroll-mt-4 flex-col rounded-xl border p-4" />}
    >
      <div className="flex items-center justify-between gap-2">
        <CollapsibleTrigger className="group/trigger -ms-1 flex min-w-0 items-center gap-2 rounded-md px-1 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <IconChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]/trigger:rotate-90" />
          <IconStethoscope className="size-5 shrink-0 text-muted-foreground" />
          <h2 id="diagnostics" className="font-semibold">
            Diagnostics
          </h2>
          <span className="truncate text-sm text-muted-foreground tabular-nums">
            {[
              issues.length > 0 && `${issues.length} ${issues.length === 1 ? "issue" : "issues"}`,
              recommendations.length > 0 &&
                `${recommendations.length} ${recommendations.length === 1 ? "recommendation" : "recommendations"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </CollapsibleTrigger>
        <RerunDiagnosticsButton variant="ghost" size="sm" />
      </div>

      <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0">
        <div className="flex flex-col gap-4 pt-2">
          <p className="text-sm text-muted-foreground">
            Based on Harvard Career Services and r/EngineeringResumes guidance.
          </p>

          <div className="flex max-h-[32rem] flex-col gap-4 overflow-y-auto">
            {issues.length > 0 && (
              <FindingList
                id="issues"
                title="Issues"
                icon={<IconAlertTriangle className="size-4 text-amber-500" />}
                findings={issues}
                dot="bg-amber-500"
              />
            )}
            {recommendations.length > 0 && (
              <FindingList
                id="recommendations"
                title="Recommendations"
                icon={<IconBulb className="size-4 text-sky-500" />}
                findings={recommendations}
                dot="bg-sky-500"
              />
            )}
          </div>

          {chat && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <p className="text-xs text-muted-foreground">Want help rewriting?</p>
              <Button variant="outline" size="sm" onClick={() => openClaudeChat(IMPROVE_MESSAGE)}>
                <IconMessageCircle />
                Fix with Claude
              </Button>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function FindingList({
  id,
  title,
  icon,
  findings,
  dot,
}: {
  id: string
  title: string
  icon: React.ReactNode
  findings: Finding[]
  dot: string
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-4 flex-col gap-3">
      <h3 id={`${id}-title`} className="flex items-center gap-1.5 text-sm font-medium">
        {icon}
        {title}
        <span className="text-muted-foreground tabular-nums">{findings.length}</span>
      </h3>
      <ul className="flex flex-col gap-3 text-sm">
        {findings.map((f, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${dot}`} />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{f.where}</p>
              <p>{f.message}</p>
              {f.excerpt && <p className="truncate text-xs text-muted-foreground italic">“{f.excerpt}”</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Runs the diagnostics again. They're computed from the saved profile on every
 * load, so this posts an empty action: React Router then reloads the page's
 * and the sidebar's data. Useful after Claude changes the resume through MCP,
 * which the open page doesn't hear about.
 */
export function RerunDiagnosticsButton(props: Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  const navigation = useNavigation()
  const running = navigation.state !== "idle" && navigation.formData?.get("intent") === "diagnose"

  return (
    <Form method="post">
      <input type="hidden" name="intent" value="diagnose" />
      <Button type="submit" disabled={running} {...props}>
        <IconRefresh className={running ? "animate-spin" : undefined} />
        {running ? "Running…" : "Run diagnostics"}
      </Button>
    </Form>
  )
}
