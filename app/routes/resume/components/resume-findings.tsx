import { useState } from "react"
import { Form, useNavigation } from "react-router"
import { IconAlertTriangle, IconBulb, IconCircleCheck, IconMessageCircle, IconRefresh, IconX } from "@tabler/icons-react"

import { FloatingClaudeChat, useClaudeChatAvailable } from "~/components/app-shell/claude-chat"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { Button } from "~/components/ui/button"
import { countsText, isIssue } from "~/components/section-findings"
import type { Finding } from "~/lib/resume-check"

// The resume check (app/lib/resume-check.ts) on the Resume page: a banner at the top that says the
// resume has issues, and which findings go in each section's alert (the alert itself is shared:
// ~/components/section-findings). Amber for issues (to fix), sky for recommendations, as on the
// Experience page.

/** Typed into the chat for the user to send; the chat already follows the resume-builder skill. */
const IMPROVE_MESSAGE =
  "Help me work through the issues and recommendations Anvil found in my resume. Start with the changes that would help most, ask me for anything you need to know, and show me the before and after before you save anything."


/** A finding's section: the start of its `where` ("Basics", "Skills", "Work History"…). */
export type FindingSection = "Basics" | "Skills" | "Work History" | "Projects" | "Education"

/** The findings that belong to one section. */
export function findingsIn(findings: Finding[], section: FindingSection) {
  return findings.filter((f) => f.where.split(" · ")[0] === section)
}


/**
 * The banner at the top of the Resume page: the resume as it stands has issues, with a short
 * suggestion of where to start. The details are in each section's alert. "Fix with Claude" opens a
 * chat window next to it; while it's open the banner stays, even once nothing is left to fix.
 */
export function ResumeFindingsBanner({ findings }: { findings: Finding[] }) {
  const chat = useClaudeChatAvailable()
  const [chatting, setChatting] = useState(false)
  if (findings.length === 0 && !chatting) return null
  const hasIssues = findings.some(isIssue)
  const done = findings.length === 0
  const Icon = done ? IconCircleCheck : hasIssues ? IconAlertTriangle : IconBulb
  const tone = done
    ? { box: "border-emerald-500/40 bg-emerald-500/5", icon: "text-emerald-600 dark:text-emerald-500" }
    : hasIssues
      ? { box: "border-amber-500/40 bg-amber-500/5", icon: "text-amber-600 dark:text-amber-500" }
      : { box: "border-sky-500/40 bg-sky-500/5", icon: "text-sky-600 dark:text-sky-500" }

  return (
    <Alert role="status" className={tone.box}>
      <Icon className={tone.icon} />
      <AlertTitle>
        {done ? "Nothing left to fix" : hasIssues ? "Your resume has issues to fix" : "Your resume could be stronger"}
        {!done && <span className="ms-2 font-normal text-muted-foreground tabular-nums">{countsText(findings)}</span>}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>
          {done
            ? "The check found nothing more on your resume."
            : hasIssues
              ? "Start with the issues: they're mistakes recruiters notice. Each section below lists what it found there."
              : "A few recommendations, listed in each section below. Numbers and plain, past-tense verbs make the biggest difference."}
        </p>
        <div className="flex flex-wrap gap-2">
          {chat && (
            <FloatingClaudeChat
              message={IMPROVE_MESSAGE}
              title="Fix your resume with Claude"
              open={chatting}
              onOpenChange={setChatting}
              trigger={
                <Button variant="outline" size="sm">
                  {chatting ? <IconX /> : <IconMessageCircle />}
                  {chatting ? "Close chat" : "Fix with Claude"}
                </Button>
              }
            />
          )}
          {!done && <CheckAgainButton />}
        </div>
      </AlertDescription>
    </Alert>
  )
}



/**
 * Checks the resume again. The check runs on the saved profile at every load, so this posts an
 * empty action and React Router reloads the page's and the sidebar's data. Useful after Claude
 * changes the resume through MCP, which the open page doesn't hear about.
 */
function CheckAgainButton() {
  const navigation = useNavigation()
  const running = navigation.state !== "idle" && navigation.formData?.get("intent") === "diagnose"

  return (
    <Form method="post">
      <input type="hidden" name="intent" value="diagnose" />
      <Button type="submit" variant="ghost" size="sm" disabled={running}>
        <IconRefresh className={running ? "animate-spin" : undefined} />
        {running ? "Checking…" : "Check again"}
      </Button>
    </Form>
  )
}
