import { useEffect, useState } from "react"
import { useFetcher, useRevalidator } from "react-router"
import { IconLoader2, IconSparkles } from "@tabler/icons-react"

import { agentName, useAgentChoice, useCanRunAgent } from "~/components/claude-run"
import type { CoverLetterHints } from "~/lib/cover-letter-hints"
import { useT } from "~/lib/i18n"
import type { AgentJobView } from "~/routes/api/claude/route"

type JobData = { job: AgentJobView | null }

/** Once per posting in this browser tab, so a failed or declined run isn't retried on every visit. */
function triedKey(applicationId: number, hints: CoverLetterHints) {
  return `anvil-hints-tried:${applicationId}:${hints.postingHash}`
}

function firstTry(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, "1")
    return true
  } catch {
    return false // No storage: don't risk starting a run on every visit.
  }
}

/**
 * The AI pass over the questionnaire's suggestions: while the chips are the
 * rule-based ones, it starts on its own (with the agent picked for this
 * browser), shows one quiet line while it runs, and reloads the chips when
 * it's done. If it fails, the rule-based chips stay and it offers a retry.
 */
export function SuggestionsRun({
  applicationId,
  hints,
  runningJobId,
}: {
  applicationId: number
  hints: CoverLetterHints | null
  /** A suggestions run already going (another tab, or before a reload). */
  runningJobId: string | null
}) {
  const t = useT()
  const canRun = useCanRunAgent()
  const choice = useAgentChoice()
  const start = useFetcher<JobData>()
  const poll = useFetcher<JobData>()
  const { revalidate } = useRevalidator()
  const [jobId, setJobId] = useState(runningJobId)

  const needed = hints?.source === "rules"
  const usable = canRun && choice.ready && choice.agent !== null && (!choice.provider || Boolean(choice.model))

  const run = () =>
    start.submit(
      {
        task: "cover-letter-hints",
        applicationId: String(applicationId),
        agent: choice.agent ?? "claude",
        ...(choice.provider && { model: choice.model }),
      },
      { method: "post", action: "/api/claude" },
    )

  // Start on its own, once per posting.
  useEffect(() => {
    if (!needed || !usable || jobId || start.state !== "idle" || !hints) return
    if (firstTry(triedKey(applicationId, hints))) run()
    // run() reads the agent choice, which `usable` already waits on.
  }, [needed, usable, jobId, applicationId, hints])

  useEffect(() => {
    if (start.data?.job) setJobId(start.data.job.id)
  }, [start.data])

  const job = (poll.data?.job?.id === jobId ? poll.data.job : null) ?? (start.data?.job?.id === jobId ? start.data.job : null)
  const status = jobId ? (job?.status ?? "running") : null

  // Follow the run until it ends.
  useEffect(() => {
    if (!jobId || status !== "running" || poll.state !== "idle") return
    const timer = setTimeout(() => poll.load(`/api/claude?job=${jobId}`), 2000)
    return () => clearTimeout(timer)
  }, [jobId, status, poll.state, poll])

  // Done: load the new chips.
  useEffect(() => {
    if (status === "done") revalidate()
  }, [status, revalidate])

  if (!hints || !canRun) return null
  const agent = job?.agent ?? (choice.agent ? agentName(choice.agent) : "")

  if (status === "running" || start.state !== "idle") {
    return (
      <p role="status" className="flex items-start gap-2 text-xs text-muted-foreground">
        <IconLoader2 className="mt-px size-3.5 shrink-0 animate-spin" aria-hidden />
        {t("coverLetter.hints.running", { agent })}
      </p>
    )
  }

  // The rule-based chips are showing, and no run is going: after a failure, or when it wasn't started.
  // (Not right after a run is done: the new chips are on their way.)
  if (needed && usable && status !== "done") {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground" role={status === "failed" ? "alert" : undefined}>
        {status === "failed" && <span>{t("coverLetter.hints.failed", { agent })}</span>}
        <button
          type="button"
          onClick={run}
          className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline"
        >
          <IconSparkles className="size-3.5" aria-hidden />
          {status === "failed"
            ? t("coverLetter.hints.retry")
            : t("coverLetter.hints.suggest", { agent: agentName(choice.agent!) })}
        </button>
      </div>
    )
  }
  return null
}
