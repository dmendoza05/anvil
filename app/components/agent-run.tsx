import { useEffect, useId, useRef, useState } from "react"
import { useFetcher, useRouteLoaderData, useSearchParams } from "react-router"
import { IconAlertTriangle, IconCircleCheck, IconLoader2, IconSparkles, IconX } from "@tabler/icons-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { AGENT_RUN_PARAM } from "~/lib/agent-run-param"
import { PinnedAlertDialogContent, PinnedDialogBody, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import type { AgentName } from "~/lib/agent-settings"
import { isProviderId, PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import { PREF_KEYS, readPref, writePref } from "~/lib/preferences"
import type { loader as rootLoader } from "~/root"
import type { AgentJobView } from "~/routes/api/agent/route"
import type { loader as modelsLoader } from "~/routes/api/models/route"

const PARAM = AGENT_RUN_PARAM
const POLL_MS = 1500
/** One fetcher, shared by the button and the status panel, holds the run's latest state. */
const JOB_FETCHER = "claude-job"

type JobData = { job: AgentJobView | null }

export type AgentKind = AgentName

/** The agent's name on buttons: "Tailor with Claude", "Tailor with OpenAI". */
export function agentName(agent: AgentKind): string {
  return agent === "claude" ? "Claude" : PROVIDERS[agent].name
}

function useAgents() {
  return useRouteLoaderData<typeof rootLoader>("root")?.agents ?? { claude: false, providers: [] }
}

/**
 * Whether to show the agent buttons: Anvil is open on this computer, with Claude
 * Code installed or an API provider set up.
 */
export function useCanRunAgent(): boolean {
  const agents = useAgents()
  return agents.claude || agents.providers.length > 0
}

/**
 * The agent to run with, and for a provider the model: the choice saved in this
 * browser when that agent is available, else Claude Code, else the first provider.
 * `ready` turns true once the saved choice is read (after hydrating): until then
 * it's the default, so don't start anything on your own before it.
 */
export function useAgentChoice() {
  const agents = useAgents()
  const [saved, setSaved] = useState<{
    agent: string | null
    models: Partial<Record<ProviderId, string>>
    ready: boolean
  }>({
    agent: null,
    models: {},
    ready: false,
  })
  useEffect(() => {
    const models: Partial<Record<ProviderId, string>> = {}
    for (const p of agents.providers) {
      const model = readPref(PREF_KEYS.model(p.id))
      if (model) models[p.id] = model
    }
    setSaved({ agent: readPref(PREF_KEYS.agent), models, ready: true })
  }, [agents.providers])

  const savedProvider = isProviderId(saved.agent) ? agents.providers.find((p) => p.id === saved.agent) : undefined
  const agent: AgentKind | null =
    savedProvider?.id ?? (agents.claude ? "claude" : (agents.providers[0]?.id ?? null))
  const provider = agent && agent !== "claude" ? agents.providers.find((p) => p.id === agent) : undefined
  const model = provider ? saved.models[provider.id] || provider.defaultModel : ""

  return {
    agents,
    agent,
    provider,
    model,
    ready: saved.ready,
    setAgent: (next: AgentKind) => {
      writePref(PREF_KEYS.agent, next)
      setSaved((s) => ({ ...s, agent: next }))
    },
    setModel: (next: string) => {
      if (!provider) return
      const value = next.trim() || null
      writePref(PREF_KEYS.model(provider.id), value)
      setSaved((s) => ({ ...s, models: { ...s.models, [provider.id]: value ?? undefined } }))
    },
  }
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
 * Starts Claude Code on this computer. The run's id goes in the URL (?agent=…),
 * so AgentJobStatus can follow it, and still show the summary after the page
 * reloads with Claude's changes.
 *
 * The button stays disabled while the run is going. Pass `activeJobId` (a run
 * already going when the page loaded, say in another tab) to follow that one.
 * With `confirm`, it first asks in a dialog that can be turned off for good.
 */
export function AskAgentButton({
  task,
  applicationId,
  activeJobId,
  confirm: confirmFor,
  label,
  beforeRun,
  disabled = false,
}: {
  task: "import" | "tailor" | "cover-letter" | "cover-letter-base"
  applicationId?: number
  activeJobId?: string | null
  /** The dialog shown first, worded for the agent that will run. */
  confirm?: (agent: AgentKind) => { title: string; description: React.ReactNode; action: string } | undefined
  /** The button text for an agent, e.g. (name) => `Tailor with ${name}`. */
  label: (agentName: string) => string
  /** Runs (and is awaited) just before the agent starts: say, saving what the agent will read. */
  beforeRun?: () => Promise<unknown>
  disabled?: boolean
}) {
  const choice = useAgentChoice()
  const agent = choice.agent ?? "claude"
  const confirm = confirmFor?.(agent)
  const skipKey = PREF_KEYS.skipAgentConfirm(agent === "claude" ? task : `${task}:${agent}`)
  const start = useFetcher<{ job: AgentJobView }>()
  const tracked = useFetcher<JobData>({ key: JOB_FETCHER })
  const [searchParams, setSearchParams] = useSearchParams()
  const jobId = searchParams.get(PARAM)
  const startedId = start.data?.job.id
  const [asking, setAsking] = useState(false)
  const [dontAsk, setDontAsk] = useState(false)
  const [preparing, setPreparing] = useState(false)

  // Follow the run we started, or one that was already going.
  const follow = startedId ?? activeJobId ?? null
  useEffect(() => {
    if (follow && jobId !== follow) setJobParam(setSearchParams, follow)
    // Only when there's a new run to follow, not on every URL change.
  }, [follow])

  const trackedJob = tracked.data?.job?.id === jobId ? tracked.data.job : undefined
  const busy =
    preparing ||
    start.state !== "idle" ||
    (jobId !== null &&
      (trackedJob ? trackedJob.status === "running" : jobId === startedId || jobId === activeJobId))

  const run = async () => {
    if (beforeRun) {
      setPreparing(true)
      try {
        await beforeRun()
      } finally {
        setPreparing(false)
      }
    }
    await start.submit(
      {
        task,
        agent,
        ...(agent !== "claude" && { model: choice.model }),
        ...(applicationId !== undefined && { applicationId: String(applicationId) }),
      },
      { method: "post", action: "/api/agent" },
    )
  }

  const workingName = trackedJob?.agent ?? (agent === "claude" ? "Claude" : choice.model)

  const onClick = () => {
    if (confirm && readPref(skipKey) !== "1") {
      setDontAsk(false)
      setAsking(true)
    } else {
      run()
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <AgentPicker choice={choice} disabled={busy} />
        <Button type="button" disabled={disabled || busy || (agent !== "claude" && !choice.model)} onClick={onClick}>
          {busy ? <IconLoader2 className="animate-spin" /> : <IconSparkles />}
          {busy ? `${workingName} is working…` : label(agentName(agent))}
        </Button>
      </div>
      {confirm && (
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <PinnedAlertDialogContent>
            <PinnedDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription render={<div />}>{confirm.description}</AlertDialogDescription>
            </PinnedDialogHeader>
            <PinnedDialogBody>
              <Label className="flex items-center gap-2 text-sm font-normal">
                <Checkbox checked={dontAsk} onCheckedChange={(checked) => setDontAsk(checked === true)} />
                Don't show this again
              </Label>
            </PinnedDialogBody>
            <PinnedDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (dontAsk) writePref(skipKey, "1")
                  setAsking(false)
                  run()
                }}
              >
                <IconSparkles />
                {confirm.action}
              </AlertDialogAction>
            </PinnedDialogFooter>
          </PinnedAlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
}

/**
 * Picks who runs the task when an API provider is set up: Claude Code (if
 * installed) or one of the providers, and the provider's model. Hidden when
 * Claude Code is the only choice. The choice is saved in this browser.
 */
export function AgentPicker({ choice, disabled }: { choice: ReturnType<typeof useAgentChoice>; disabled: boolean }) {
  const { agents, agent, provider, model, setAgent, setModel } = choice
  const models = useFetcher<typeof modelsLoader>()
  const listId = useId()
  const modelId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  // The list the fetcher holds is for this provider's models.
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  if (agents.providers.length === 0 || !agent) return null

  const options: Record<string, string> = {
    ...(agents.claude && { claude: "Claude Code" }),
    ...Object.fromEntries(agents.providers.map((p) => [p.id, p.name])),
  }
  const modelsUrl = provider ? `/api/models/${provider.id}` : null
  const loadModels = () => {
    if (modelsUrl && models.state === "idle" && loadedUrl !== modelsUrl) {
      setLoadedUrl(modelsUrl)
      models.load(modelsUrl)
    }
  }
  const list = loadedUrl === modelsUrl && models.state === "idle" ? models.data : undefined

  return (
    <>
      {Object.keys(options).length > 1 && (
        <Select
          value={agent}
          items={options}
          onValueChange={(value) => {
            if (!value) return
            setAgent(value as AgentKind)
            setDraft(null)
          }}
          disabled={disabled}
        >
          <SelectTrigger aria-label="Run with" className="min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(options).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {provider && (
        <div key={provider.id} className="flex min-w-0 flex-col gap-1">
          <Label htmlFor={modelId} className="text-xs text-muted-foreground">
            {provider.name} model
          </Label>
          <Input
            id={modelId}
            list={listId}
            value={draft ?? model}
            disabled={disabled}
            spellCheck={false}
            autoComplete="off"
            placeholder={provider.defaultModel}
            className="w-64 max-w-full font-mono text-xs"
            onFocus={loadModels}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              if (draft !== null) setModel(draft)
              setDraft(null)
            }}
          />
          <datalist id={listId}>
            {list?.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.promptPerMillion !== null ? `${m.name} · $${m.promptPerMillion.toFixed(2)}/M input` : m.name}
              </option>
            ))}
          </datalist>
          {list?.error && <p className="text-xs text-muted-foreground">{list.error}</p>}
        </div>
      )}
    </>
  )
}

/** Follows the agent run named in ?agent=…: progress while it runs, then Claude's summary. */
export function AgentJobStatus() {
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
    const url = `/api/agent?job=${encodeURIComponent(jobId)}`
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
    // The agent saved its changes: reload so every form on the page shows them.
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
            ? `${job.agent} is working on it…`
            : job.status === "done"
              ? `${job.agent} is done`
              : `${job.agent} couldn't finish`}
        </p>
        {job.status === "running" && (
          <p className="text-muted-foreground">
            {job.steps.at(-1) ?? `Starting ${job.agent}`}… This usually takes a few minutes. The page reloads when it's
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
