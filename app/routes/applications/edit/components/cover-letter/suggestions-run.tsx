import { useEffect } from "react"
import { IconLoader2, IconSparkles } from "@tabler/icons-react"

import { useCanRunAgent } from "~/components/claude-run"
import type { CoverLetterHints } from "~/lib/cover-letter-hints"
import { useT } from "~/lib/i18n"
import { useAgentRun } from "~/components/use-agent-run"

/** Once per posting in this browser tab, so a failed or declined run isn't retried on every visit. */
function firstTry(applicationId: number, hints: CoverLetterHints): boolean {
  const key = `anvil-hints-tried:${applicationId}:${hints.postingHash}`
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
 * rule-based ones, it starts on its own once the tab is open (with the agent picked for this
 * browser), shows one quiet line while it runs, and reloads the chips when
 * it's done. If it fails, the rule-based chips stay and it offers a retry.
 */
export function SuggestionsRun({
  applicationId,
  hints,
  runningJobId,
  active,
}: {
  applicationId: number
  hints: CoverLetterHints | null
  /** A suggestions run already going (another tab, or before a reload). */
  runningJobId: string | null
  /** The Cover letter tab is open: it stays mounted when it isn't, and a run can cost money. */
  active: boolean
}) {
  const t = useT()
  const canRun = useCanRunAgent()
  const run = useAgentRun(runningJobId)
  const needed = hints?.source === "rules"
  const start = () => run.start({ task: "cover-letter-hints", applicationId: String(applicationId) })

  // Start on its own, once per posting.
  useEffect(() => {
    if (active && needed && run.usable && !run.status && !run.busy && hints && firstTry(applicationId, hints)) start()
    // start() reads the agent choice, which `usable` already waits on.
  }, [active, needed, run.usable, run.status, run.busy, applicationId, hints])

  if (!hints || !canRun) return null
  const agent = run.job?.agent ?? run.agentName

  if (run.busy) {
    return (
      <p role="status" className="flex items-start gap-2 text-xs text-muted-foreground">
        <IconLoader2 className="mt-px size-3.5 shrink-0 animate-spin" aria-hidden />
        {t("coverLetter.hints.running", { agent })}
      </p>
    )
  }

  // The rule-based chips are showing and no run is going: after a failure, or when it wasn't started.
  // (Not right after a run is done: the new chips are on their way.)
  if (needed && run.usable && run.status !== "done") {
    return (
      <div
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
        role={run.status === "failed" ? "alert" : undefined}
      >
        {run.status === "failed" && <span>{t("coverLetter.hints.failed", { agent })}</span>}
        <button
          type="button"
          onClick={start}
          className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline"
        >
          <IconSparkles className="size-3.5" aria-hidden />
          {run.status === "failed" ? t("coverLetter.hints.retry") : t("coverLetter.hints.suggest", { agent: run.agentName })}
        </button>
      </div>
    )
  }
  return null
}
