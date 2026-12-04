import { useState } from "react"
import { useRevalidator } from "react-router"
import { IconExternalLink, IconKey, IconLoader2, IconRefresh } from "@tabler/icons-react"

import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Label } from "~/components/ui/label"
import { Switch } from "~/components/ui/switch"
import { setAgentEnabled, type AgentName } from "~/lib/agent-settings"
import type { ClaudeInstall } from "~/lib/agents/claude-code.server"
import type { AgentSetup, AgentState } from "~/lib/agents/jobs.server"
import { PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import { cn } from "~/lib/utils"
import { AddProviderButton, type ProviderAdder } from "./add-provider"
import type { ProviderSettings } from "./api-keys-section"
import { SettingsCard, SettingsSection } from "./settings-card"
import { jumpToSection, keyCardId, SETTINGS_IDS } from "./settings-nav"

type AgentStatus = "active" | "off" | "setup"

function statusOf({ ready, enabled }: AgentState): AgentStatus {
  if (!ready) return "setup"
  return enabled ? "active" : "off"
}

/** Each agent Anvil can use: whether it's active, set up but turned off, or still needs setting up. */
export function AgentsSection({
  local,
  setup,
  claude,
  providers,
  adder,
}: {
  local: boolean
  setup: AgentSetup
  claude: ClaudeInstall | null
  providers: ProviderSettings[]
  adder: ProviderAdder
}) {
  return (
    <SettingsSection
      id={SETTINGS_IDS.agents}
      title="AI agents"
      description="Anvil can use Claude Code, or a model from another AI service, to fill in, improve and tailor your resume. All are optional: set up the ones you have."
    >
      {!local ? (
        <SettingsCard
          title="Only on the computer Anvil runs on"
          description="AI agents can only be used and set up when Anvil is open on the computer it runs on (localhost). Open Anvil there to change them."
        />
      ) : (
        <>
          <AgentsSummary setup={setup} shown={adder.shown} />
          <ClaudeCodeAgent claude={claude} status={statusOf(setup.claude)} />
          <ProvidersCard
            setup={setup}
            providers={providers.filter((p) => adder.shown.includes(p.id))}
            adder={adder}
          />
        </>
      )}
    </SettingsSection>
  )
}

const nameOf = (agent: "claude" | ProviderId) => (agent === "claude" ? "Claude Code" : PROVIDERS[agent].name)

/** Which agents are active, turned off, or still need setting up, by name. Only the ones on the page. */
function AgentsSummary({ setup, shown }: { setup: AgentSetup; shown: ProviderId[] }) {
  const all: ["claude" | ProviderId, AgentStatus][] = [
    ["claude", statusOf(setup.claude)],
    ...shown.map((id) => [id, statusOf(setup.providers[id])] as [ProviderId, AgentStatus]),
  ]
  const named = (status: AgentStatus) => all.filter(([, s]) => s === status).map(([agent]) => nameOf(agent))
  const active = named("active")
  const off = named("off")
  const pending = named("setup")
  return (
    <p className="text-sm text-muted-foreground" role="status">
      {active.length > 0 ? (
        <>
          Active: <span className="font-medium text-foreground">{active.join(", ")}</span>.
        </>
      ) : (
        "No agent is active yet."
      )}
      {off.length > 0 && ` Turned off: ${off.join(", ")}.`}
      {pending.length > 0 && ` Needs setting up: ${pending.join(", ")}.`}
    </p>
  )
}

const STATUS_LABEL: Record<AgentStatus, string> = { active: "Active", off: "Turned off", setup: "Needs setup" }

function StatusBadge({ status }: { status: AgentStatus }) {
  return (
    <Badge variant={status === "active" ? "secondary" : "outline"} className="gap-1.5">
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          status === "active" && "bg-emerald-500",
          status === "off" && "bg-muted-foreground",
          status === "setup" && "bg-amber-500",
        )}
      />
      {STATUS_LABEL[status]}
    </Badge>
  )
}

function AgentSwitch({ agent, enabled, label }: { agent: AgentName; enabled: boolean; label: string }) {
  const { revalidate } = useRevalidator()
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={`agent-${agent}`} className="text-sm text-muted-foreground">
        {enabled ? "On" : "Off"}
      </Label>
      <Switch
        id={`agent-${agent}`}
        aria-label={`Use ${label}`}
        checked={enabled}
        onCheckedChange={(checked) => {
          setAgentEnabled(agent, checked)
          revalidate()
        }}
      />
    </div>
  )
}

/** Facts about an agent, as label/value pairs. */
function Details({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 truncate">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function AgentCard({
  id,
  agent,
  name,
  status,
  description,
  children,
}: {
  id: string
  agent: AgentName
  name: string
  status: AgentStatus
  description: string
  children?: React.ReactNode
}) {
  return (
    <SettingsCard
      id={id}
      title={
        <span className="flex flex-wrap items-center gap-2">
          {name}
          <StatusBadge status={status} />
        </span>
      }
      description={description}
      aside={status !== "setup" && <AgentSwitch agent={agent} enabled={status === "active"} label={name} />}
    >
      {children}
    </SettingsCard>
  )
}

function ClaudeCodeAgent({ claude, status }: { claude: ClaudeInstall | null; status: AgentStatus }) {
  const { revalidate } = useRevalidator()
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  const check = async () => {
    setChecking(true)
    setResult(null)
    try {
      const res = await fetch("/api/claude/status?refresh=1", { headers: { Accept: "application/json" } })
      if (!res.ok) throw new Error(String(res.status))
      const s: { installed: boolean | null } = await res.json()
      if (s.installed) revalidate()
      else setResult("Claude Code still isn't found on this computer.")
    } catch {
      setResult("Couldn't reach Anvil's server. Is it still running?")
    } finally {
      setChecking(false)
    }
  }

  return (
    <AgentCard
      id={SETTINGS_IDS.claudeCode}
      agent="claude"
      name="Claude Code"
      status={status}
      description="Uses your own Claude account through Claude Code, so Anvil needs no Anthropic API key. Powers the chat panel and the Ask Claude buttons."
    >
      {status === "setup" ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Install Claude Code on this computer, then run <code className="font-mono">claude</code> once in a
            terminal to sign in. You don't need to restart Anvil.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<a href="https://claude.com/claude-code" target="_blank" rel="noreferrer" />}
            >
              <IconExternalLink />
              Get Claude Code
            </Button>
            <Button type="button" size="sm" disabled={checking} onClick={check}>
              {checking ? <IconLoader2 className="animate-spin" /> : <IconRefresh />}
              Check again
            </Button>
          </div>
          {result && (
            <p role="status" className="text-sm text-destructive">
              {result}
            </p>
          )}
        </div>
      ) : (
        <Details
          rows={[
            ["Version", claude?.version ?? "Unknown"],
            ["Account", "Your Claude sign-in"],
            ["Billing", "Through your Claude account"],
          ]}
        />
      )}
    </AgentCard>
  )
}

/** The API providers added: each one's status, model, and switch or a way to finish setting it up. */
function ProvidersCard({
  setup,
  providers,
  adder,
}: {
  setup: AgentSetup
  providers: ProviderSettings[]
  adder: ProviderAdder
}) {
  // Set up first, in the providers' usual order within each group.
  const rows = [...providers].sort(
    (a, b) => Number(setup.providers[b.id].ready) - Number(setup.providers[a.id].ready),
  )
  return (
    <SettingsCard
      id={SETTINGS_IDS.providers}
      title="API providers"
      description="Run tasks with a model from another AI service, with your own API key, or with Ollama on this computer."
      aside={rows.length > 0 && <AddProviderButton shown={adder.shown} onAdd={adder.onAdd} />}
    >
      {rows.length > 0 ? (
        <ul className="-my-2 flex flex-col divide-y">
          {rows.map((settings) => (
            <ProviderRow key={settings.id} settings={settings} state={setup.providers[settings.id]} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-4">
          <p className="text-sm text-muted-foreground">
            None added yet. Add OpenAI, Gemini, Grok, DeepSeek, OpenRouter or a local Ollama to use it alongside, or
            instead of, Claude Code.
          </p>
          <AddProviderButton shown={adder.shown} onAdd={adder.onAdd} variant="default" />
        </div>
      )}
    </SettingsCard>
  )
}

function ProviderRow({ settings, state }: { settings: ProviderSettings; state: AgentState }) {
  const provider = PROVIDERS[settings.id]
  const status = statusOf(state)
  const model = settings.model.value ?? provider.fallbackModel
  const target = keyCardId(settings.id)

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {provider.name}
          <StatusBadge status={status} />
        </span>
        <span className="truncate text-sm text-muted-foreground">
          {status === "setup" ? (
            provider.description
          ) : (
            <>
              <span className="font-mono text-xs">{model}</span> · {provider.billing}
            </>
          )}
        </span>
      </div>
      {status === "setup" ? (
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<a href={`#${target}`} onClick={jumpToSection(target)} />}
        >
          <IconKey />
          {provider.keyEnv ? "Add API key" : "Connect"}
        </Button>
      ) : (
        <AgentSwitch agent={settings.id} enabled={status === "active"} label={provider.name} />
      )}
    </li>
  )
}
