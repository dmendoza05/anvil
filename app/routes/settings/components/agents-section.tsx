import { useEffect, useRef, useState } from "react"
import { useFetcher, useRevalidator } from "react-router"
import { IconExternalLink, IconKey, IconLoader2, IconPlugConnected, IconRefresh, IconTrash } from "@tabler/icons-react"

import { ConfirmRemove } from "~/components/item-menu"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Switch } from "~/components/ui/switch"
import { setAgentEnabled, type AgentName } from "~/lib/agent-settings"
import type { ClaudeInstall } from "~/lib/agents/claude-code.server"
import type { AgentSetup } from "~/lib/agents/jobs.server"
import type { OpenRouterKeyInfo } from "~/lib/agents/openrouter.server"
import type { SettingsAction } from "../route"
import { ActionMessage, SettingsCard, SettingsSection } from "./settings-card"

type OpenRouterSettings = {
  keySource: "env" | "file" | null
  model: { source: "env" | "file" | null; value: string | null }
  fallbackModel: string
} | null

/** Claude Code and OpenRouter: whether each is set up, its on/off switch, and the OpenRouter API key. */
export function AgentsSection({
  local,
  setup,
  claude,
  openrouter,
}: {
  local: boolean
  setup: AgentSetup
  claude: ClaudeInstall | null
  openrouter: OpenRouterSettings
}) {
  return (
    <SettingsSection
      title="AI agents & API keys"
      description="Anvil can use Claude Code or a model from OpenRouter to fill in, improve and tailor your resume. Both are optional."
    >
      {!local ? (
        <SettingsCard
          title="Only on the computer Anvil runs on"
          description="AI agents and their API keys can only be set up when Anvil is open on the computer it runs on (localhost). Open Anvil there to change them."
        />
      ) : (
        <>
          <ClaudeCodeCard claude={claude} enabled={setup.claude.enabled} />
          <OpenRouterCard settings={openrouter} ready={setup.openrouter.ready} enabled={setup.openrouter.enabled} />
        </>
      )}
    </SettingsSection>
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

function ClaudeCodeCard({ claude, enabled }: { claude: ClaudeInstall | null; enabled: boolean }) {
  const { revalidate } = useRevalidator()
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const installed = claude?.installed === true

  const check = async () => {
    setChecking(true)
    setResult(null)
    try {
      const res = await fetch("/api/claude/status?refresh=1", { headers: { Accept: "application/json" } })
      if (!res.ok) throw new Error(String(res.status))
      const status: { installed: boolean | null } = await res.json()
      if (status.installed) revalidate()
      else setResult("Claude Code still isn't found on this computer.")
    } catch {
      setResult("Couldn't reach Anvil's server. Is it still running?")
    } finally {
      setChecking(false)
    }
  }

  return (
    <SettingsCard
      title={
        <span className="flex flex-wrap items-center gap-2">
          Claude Code
          {installed ? (
            <Badge variant="secondary">Installed{claude?.version ? ` · ${claude.version}` : ""}</Badge>
          ) : (
            <Badge variant="outline">Not found</Badge>
          )}
        </span>
      }
      description="Uses your own Claude account through Claude Code, so Anvil needs no Anthropic API key. Powers the chat panel and the Ask Claude buttons."
      aside={installed && <AgentSwitch agent="claude" enabled={enabled} label="Claude Code" />}
    >
      {!installed && (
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
      )}
    </SettingsCard>
  )
}

function formatUsd(n: number) {
  return `$${n.toFixed(2)}`
}

function KeyInfo({ info }: { info: OpenRouterKeyInfo }) {
  const parts = [
    info.usage !== null && `${formatUsd(info.usage)} used`,
    info.limit !== null ? `limit ${formatUsd(info.limit)}` : "no spending limit",
    info.freeTier && "free tier",
  ].filter(Boolean)
  return <p className="text-sm text-muted-foreground">This key: {parts.join(" · ")}.</p>
}

function OpenRouterCard({
  settings,
  ready,
  enabled,
}: {
  settings: OpenRouterSettings
  ready: boolean
  enabled: boolean
}) {
  const fetcher = useFetcher<SettingsAction>()
  const models = useFetcher<{ models: { id: string; name: string }[]; error: string | null }>()
  const keyForm = useRef<HTMLFormElement>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const busy = fetcher.state !== "idle"
  const pending = busy ? fetcher.formData?.get("intent") : null
  const fromEnv = settings?.keySource === "env"
  const modelFromEnv = settings?.model.source === "env"

  // Clear the key field once a key is saved, so it isn't left on screen.
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.intent === "save-openrouter-key" && fetcher.data.ok) {
      keyForm.current?.reset()
    }
  }, [fetcher.state, fetcher.data])

  // The model list for suggestions, once: Anvil only serves it when a key is set.
  const modelsLoaded = useRef(false)
  useEffect(() => {
    if (!ready || modelsLoaded.current) return
    modelsLoaded.current = true
    models.load("/api/openrouter/models")
  }, [ready, models])

  return (
    <SettingsCard
      title={
        <span className="flex flex-wrap items-center gap-2">
          OpenRouter
          {ready ? (
            <Badge variant="secondary">{fromEnv ? "Key set by environment variable" : "Key saved"}</Badge>
          ) : (
            <Badge variant="outline">No API key</Badge>
          )}
        </span>
      }
      description="Runs the same tasks with any OpenRouter model that can call tools, for anyone without Claude Code. OpenRouter charges your account for each run."
      aside={ready && <AgentSwitch agent="openrouter" enabled={enabled} label="OpenRouter" />}
    >
      <fetcher.Form ref={keyForm} method="post" className="flex flex-col gap-2">
        <Label htmlFor="openrouter-key">API key</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="openrouter-key"
            name="apiKey"
            type="password"
            autoComplete="off"
            spellCheck={false}
            disabled={fromEnv}
            placeholder={ready ? "•••••••• Paste a new key to replace it" : "sk-or-v1-…"}
            className="min-w-0 flex-1 font-mono"
          />
          <Button type="submit" name="intent" value="save-openrouter-key" disabled={busy || fromEnv}>
            {pending === "save-openrouter-key" ? <IconLoader2 className="animate-spin" /> : <IconKey />}
            {ready ? "Replace key" : "Save key"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {fromEnv ? (
            <>
              The key comes from the <code className="font-mono">OPENROUTER_API_KEY</code> environment variable, which
              wins over Settings. Change or remove it where Anvil is started.
            </>
          ) : (
            <>
              Saved as <code className="font-mono">OPENROUTER_API_KEY</code> in the <code className="font-mono">.env</code>{" "}
              file in the Anvil folder, which git ignores. It never leaves this computer except to OpenRouter, and this
              page never shows it again.{" "}
              <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                Create a key on OpenRouter
              </a>
              .
            </>
          )}
        </p>
      </fetcher.Form>

      {ready && (
        <div className="flex flex-wrap gap-2">
          <fetcher.Form method="post">
            <Button type="submit" variant="outline" size="sm" name="intent" value="test-openrouter-key" disabled={busy}>
              {pending === "test-openrouter-key" ? <IconLoader2 className="animate-spin" /> : <IconPlugConnected />}
              Test key
            </Button>
          </fetcher.Form>
          {!fromEnv && (
            <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => setConfirmRemove(true)}>
              <IconTrash />
              Remove key
            </Button>
          )}
        </div>
      )}

      {fetcher.data?.keyInfo && ["test-openrouter-key", "save-openrouter-key"].includes(fetcher.data.intent) && (
        <KeyInfo info={fetcher.data.keyInfo} />
      )}
      <ActionMessage
        result={fetcher.data}
        intents={["save-openrouter-key", "remove-openrouter-key", "test-openrouter-key"]}
      />

      <hr className="border-border" />

      <fetcher.Form method="post" className="flex flex-col gap-2">
        <Label htmlFor="openrouter-model">Default model</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="openrouter-model"
            name="model"
            list="openrouter-models"
            autoComplete="off"
            spellCheck={false}
            disabled={modelFromEnv}
            defaultValue={settings?.model.value ?? ""}
            placeholder={settings?.fallbackModel}
            className="min-w-0 flex-1 font-mono"
          />
          <Button type="submit" variant="outline" name="intent" value="save-openrouter-model" disabled={busy || modelFromEnv}>
            {pending === "save-openrouter-model" && <IconLoader2 className="animate-spin" />}
            Save model
          </Button>
        </div>
        <datalist id="openrouter-models">
          {models.data?.models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </datalist>
        <p className="text-xs text-muted-foreground">
          {modelFromEnv
            ? "Set by the OPENROUTER_MODEL environment variable."
            : `Used unless you pick another model when you run a task. Leave empty for ${settings?.fallbackModel}.`}
        </p>
        <ActionMessage result={fetcher.data} intents={["save-openrouter-model"]} />
      </fetcher.Form>

      <ConfirmRemove
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Remove the OpenRouter API key?"
        description="Anvil deletes it from the .env file and stops offering OpenRouter until you add a key again. The key itself still works on OpenRouter: revoke it there if you no longer need it."
        confirmText="Remove key"
        onConfirm={() => fetcher.submit({ intent: "remove-openrouter-key" }, { method: "post" })}
      />
    </SettingsCard>
  )
}
