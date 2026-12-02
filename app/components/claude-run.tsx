import { useEffect, useRef, useState } from "react"
import { useFetcher, useRouteLoaderData, useSearchParams } from "react-router"
import { IconAlertTriangle, IconCircleCheck, IconLoader2, IconSparkles, IconX } from "@tabler/icons-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Label } from "~/components/ui/label"
import { PREF_KEYS, readPref, writePref } from "~/lib/preferences"
import type { loader as rootLoader } from "~/root"
import type { ClaudeJobView } from "~/routes/api.claude"

const PARAM = "claude"
const POLL_MS = 1500
/** One fetcher, shared by the button and the status panel, holds the run's latest state. */
const JOB_FETCHER = "claude-job"

type JobData = { job: ClaudeJobView | null }

/** Whether to show "Ask Claude" buttons: Anvil is open on this computer and Claude Code is installed. */
export function useCanRunClaude(): boolean {
  return useRouteLoaderData<typeof rootLoader>("root")?.canRunClaude ?? false
}

function setJobParam(setSearchParams: ReturnType<typeof useSearchParams>[1], id: string | null) {
  setSearchParams(
    (params) => {
      if (id) params.set(PARAM, id)
      else params.delete(PARAM)
      return params
    },
    { replace: true, preventScrollReset: true },
  )
}


/**
 * Starts Claude Code on this computer. The run's id goes in the URL (?claude=…),
 * so ClaudeJobStatus can follow it, and still show the summary after the page
 * reloads with Claude's changes.
 *
 * The button stays disabled while the run is going. Pass `activeJobId` (a run
 * already going when the page loaded, say in another tab) to follow that one.
 * With `confirm`, it first asks in a dialog that can be turned off for good.
 */
export function AskClaudeButton({
  task,
  applicationId,
  activeJobId,
  confirm,
  children,
}: {
  task: "import" | "tailor"
  applicationId?: number
  activeJobId?: string | null
  confirm?: { title: string; description: React.ReactNode; action: string }
  children: React.ReactNode
}) {
  const start = useFetcher<{ job: ClaudeJobView }>()
  const tracked = useFetcher<JobData>({ key: JOB_FETCHER })
  const [searchParams, setSearchParams] = useSearchParams()
  const jobId = searchParams.get(PARAM)
  const startedId = start.data?.job.id
  const [asking, setAsking] = useState(false)
  const [dontAsk, setDontAsk] = useState(false)

  // Follow the run we started, or one that was already going.
  const follow = startedId ?? activeJobId ?? null
  useEffect(() => {
    if (follow && jobId !== follow) setJobParam(setSearchParams, follow)
    // Only when there's a new run to follow, not on every URL change.
  }, [follow])

  const trackedJob = tracked.data?.job?.id === jobId ? tracked.data.job : undefined
  const busy =
    start.state !== "idle" ||
    (jobId !== null &&
      (trackedJob ? trackedJob.status === "running" : jobId === startedId || jobId === activeJobId))

  const run = () =>
    start.submit(
      { task, ...(applicationId !== undefined && { applicationId: String(applicationId) }) },
      { method: "post", action: "/api/claude" },
    )

  const onClick = () => {
    if (confirm && readPref(PREF_KEYS.skipClaudeConfirm(task)) !== "1") {
      setDontAsk(false)
      setAsking(true)
    } else {
      run()
    }
  }

  return (
    <>
      <Button type="button" disabled={busy} onClick={onClick}>
        {busy ? <IconLoader2 className="animate-spin" /> : <IconSparkles />}
        {busy ? "Claude is working…" : children}
      </Button>
      {confirm && (
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription render={<div />}>{confirm.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={dontAsk} onCheckedChange={(checked) => setDontAsk(checked === true)} />
              Don't show this again
            </Label>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (dontAsk) writePref(PREF_KEYS.skipClaudeConfirm(task), "1")
                  setAsking(false)
                  run()
                }}
              >
                <IconSparkles />
                {confirm.action}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
}

/** Follows the Claude run named in ?claude=…: progress while it runs, then Claude's summary. */
export function ClaudeJobStatus() {
  const [searchParams, setSearchParams] = useSearchParams()
  const jobId = searchParams.get(PARAM)
  const fetcher = useFetcher<JobData>({ key: JOB_FETCHER })
  const { load, data, state } = fetcher
  const requested = useRef<string | null>(null)
  const sawRunning = useRef(false)

  const job = data?.job && data.job.id === jobId ? data.job : undefined
  // The server no longer knows this run (it restarted, or the run expired).
  const gone = data !== undefined && data.job === null && requested.current === jobId

  useEffect(() => {
    sawRunning.current = false
  }, [jobId])

  useEffect(() => {
    if (!jobId || gone) return
    const url = `/api/claude?job=${encodeURIComponent(jobId)}`
    if (!job) {
      if (state === "idle") {
        requested.current = jobId
        load(url)
      }
      return
    }
    if (job.status === "running") {
      sawRunning.current = true
      const t = setTimeout(() => load(url), POLL_MS)
      return () => clearTimeout(t)
    }
    // Claude saved its changes: reload so every form on the page shows them.
    if (job.status === "done" && sawRunning.current) window.location.reload()
  }, [jobId, data, state, gone, job, load])

  if (!jobId || !job) return null

  return (
    <section
      aria-live="polite"
      className={
        "flex gap-3 rounded-xl border p-4 text-sm " +
        (job.status === "failed" ? "border-destructive/40 bg-destructive/5" : "border-primary/30 bg-primary/5")
      }
    >
      {job.status === "running" ? (
        <IconLoader2 className="mt-0.5 size-5 shrink-0 animate-spin text-primary" aria-hidden />
      ) : job.status === "done" ? (
        <IconCircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
      ) : (
        <IconAlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="font-medium">
          {job.status === "running"
            ? "Claude is working on it…"
            : job.status === "done"
              ? "Claude is done"
              : "Claude couldn't finish"}
        </p>
        {job.status === "running" && (
          <p className="text-muted-foreground">
            {job.steps.at(-1) ?? "Starting Claude Code"}… This usually takes a few minutes. The page reloads when it's
            done.
          </p>
        )}
        {job.result && (
          <p className="max-h-72 overflow-y-auto whitespace-pre-wrap text-muted-foreground">{job.result}</p>
        )}
      </div>
      {job.status !== "running" && (
        <Button variant="ghost" size="icon-sm" onClick={() => setJobParam(setSearchParams, null)} aria-label="Dismiss">
          <IconX />
        </Button>
      )}
    </section>
  )
}
