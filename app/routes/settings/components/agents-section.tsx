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
import { LANGUAGE_INFO, useT, type MessageKey } from "~/lib/i18n"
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
  const t = useT()
  return (
    <SettingsSection id={SETTINGS_IDS.agents} title={t("agents.title")} description={t("agents.description")}>
      {!local ? (
        <SettingsCard title={t("settings.onlyLocal")} description={t("agents.notLocal")} />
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
  const t = useT()
  const list = new Intl.ListFormat(LANGUAGE_INFO[t.language].tag, { type: "conjunction" })
  const all: ["claude" | ProviderId, AgentStatus][] = [
    ["claude", statusOf(setup.claude)],
    ...shown.map((id) => [id, statusOf(setup.providers[id])] as [ProviderId, AgentStatus]),
  ]
  const named = (status: AgentStatus) =>
    list.format(all.filter(([, s]) => s === status).map(([agent]) => nameOf(agent)))
  const active = named("active")
  const off = named("off")
  const pending = named("setup")
  return (
    <p className="text-sm text-muted-foreground" role="status">
      {active
        ? t.rich("agents.active", {
            names: active,
            b: (text) => <span className="font-medium text-foreground">{text}</span>,
          })
        : t("agents.noneActive")}
      {off && ` ${t("agents.turnedOff", { names: off })}`}
      {pending && ` ${t("agents.needsSetup", { names: pending })}`}
    </p>
  )
}

const STATUS_LABEL: Record<AgentStatus, MessageKey> = { active: "status.active", off: "status.off", setup: "status.setup" }

function StatusBadge({ status }: { status: AgentStatus }) {
  const t = useT()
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
      {t(STATUS_LABEL[status])}
    </Badge>
  )
}

function AgentSwitch({ agent, enabled, label }: { agent: AgentName; enabled: boolean; label: string }) {
  const t = useT()
  const { revalidate } = useRevalidator()
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={`agent-${agent}`} className="text-sm text-muted-foreground">
        {enabled ? t("common.on") : t("common.off")}
      </Label>
      <Switch
        id={`agent-${agent}`}
        aria-label={t("agents.use", { name: label })}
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
  const t = useT()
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
      else setResult(t("claudeSetup.notFound"))
    } catch {
      setResult(t("claudeSetup.unreachable"))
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
      description={t("claude.description")}
    >
      {status === "setup" ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {t.rich("claude.install", { code: (text) => <code className="font-mono">{text}</code> })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<a href="https://claude.com/claude-code" target="_blank" rel="noreferrer" />}
            >
              <IconExternalLink />
              {t("claude.get")}
            </Button>
            <Button type="button" size="sm" disabled={checking} onClick={check}>
              {checking ? <IconLoader2 className="animate-spin" /> : <IconRefresh />}
              {t("common.checkAgain")}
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
            [t("claude.version"), claude?.version ?? t("common.unknown")],
            [t("claude.account"), t("claude.accountValue")],
            [t("claude.billing"), t("claude.billingValue")],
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
  const t = useT()
  // Set up first, in the providers' usual order within each group.
  const rows = [...providers].sort(
    (a, b) => Number(setup.providers[b.id].ready) - Number(setup.providers[a.id].ready),
  )
  return (
    <SettingsCard
      id={SETTINGS_IDS.providers}
      title={t("providers.title")}
      description={t("providers.description")}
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
          <p className="text-sm text-muted-foreground">{t("providers.none")}</p>
          <AddProviderButton shown={adder.shown} onAdd={adder.onAdd} variant="default" />
        </div>
      )}
    </SettingsCard>
  )
}

function ProviderRow({ settings, state }: { settings: ProviderSettings; state: AgentState }) {
  const t = useT()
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
            t(`provider.${settings.id}.description`)
          ) : (
            <>
              <span className="font-mono text-xs">{model}</span> · {t(`provider.${settings.id}.billing`)}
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
          {provider.keyEnv ? t("providers.addKey") : t("providers.connect")}
        </Button>
      ) : (
        <AgentSwitch agent={settings.id} enabled={status === "active"} label={provider.name} />
      )}
    </li>
  )
}
