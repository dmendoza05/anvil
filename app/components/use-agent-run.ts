import { useEffect, useState } from "react"
import { useFetcher, useRevalidator } from "react-router"

import { agentName, useAgentChoice, useCanRunAgent } from "~/components/claude-run"
import type { AgentJobView } from "~/routes/api/claude/route"

type JobData = { job: AgentJobView | null }

/**
 * A small background run, followed quietly (no progress panel): start it with
 * the agent picked for this browser, poll it every 2 seconds, and reload the
 * page's data when it's done. For the Cover letter tab's suggestions, the letter
 * editor's ask fixes and the base letter's one-piece redrafts; the bigger runs use
 * AskClaudeButton.
 */
export function useAgentRun(runningJobId: string | null = null) {
  const canRun = useCanRunAgent()
  const choice = useAgentChoice()
  const startFetcher = useFetcher<JobData>()
  const poll = useFetcher<JobData>()
  const { revalidate } = useRevalidator()
  const [jobId, setJobId] = useState(runningJobId)

  useEffect(() => {
    if (startFetcher.data?.job) setJobId(startFetcher.data.job.id)
  }, [startFetcher.data])

  const job =
    (poll.data?.job?.id === jobId ? poll.data.job : null) ??
    (startFetcher.data?.job?.id === jobId ? startFetcher.data.job : null)
  const status: AgentJobView["status"] | null = jobId ? (job?.status ?? "running") : null

  // Follow the run until it ends.
  useEffect(() => {
    if (!jobId || status !== "running" || poll.state !== "idle") return
    const timer = setTimeout(() => poll.load(`/api/claude?job=${jobId}`), 2000)
    return () => clearTimeout(timer)
  }, [jobId, status, poll.state, poll])

  // Done: load what it saved.
  const [loadedJobId, setLoadedJobId] = useState<string | null>(null)
  useEffect(() => {
    if (status === "done") void Promise.resolve(revalidate()).then(() => setLoadedJobId(jobId))
  }, [status, jobId, revalidate])

  return {
    /** Claude Code or a provider is available, the saved choice is read, and a provider has a model. */
    usable: canRun && choice.ready && choice.agent !== null && (!choice.provider || Boolean(choice.model)),
    /** The picked agent's name: "Claude", "OpenAI"… */
    agentName: choice.agent ? agentName(choice.agent) : "",
    job,
    jobId,
    status,
    /** Done, but what it saved isn't on the page yet. */
    syncing: status === "done" && loadedJobId !== jobId,
    busy: status === "running" || startFetcher.state !== "idle",
    start: (fields: Record<string, string>) =>
      startFetcher.submit(
        { ...fields, agent: choice.agent ?? "claude", ...(choice.provider && { model: choice.model }) },
        { method: "post", action: "/api/claude" },
      ),
  }
}
