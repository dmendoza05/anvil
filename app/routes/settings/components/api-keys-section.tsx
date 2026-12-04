import { useEffect, useRef, useState } from "react"
import { useFetcher } from "react-router"
import {
  IconExternalLink,
  IconKey,
  IconLoader2,
  IconPlugConnected,
  IconPlugConnectedX,
  IconTrash,
  IconX,
} from "@tabler/icons-react"

import { ConfirmRemove } from "~/components/item-menu"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import type { AgentSetup } from "~/lib/agents/jobs.server"
import { PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import type { KeyInfo as KeyInfoData } from "~/lib/agents/providers.server"
import type { loader as modelsLoader } from "~/routes/api/models/route"
import type { SettingsAction } from "../route"
import { AddProviderButton, type ProviderAdder } from "./add-provider"
import { ActionMessage, SettingsCard, SettingsSection } from "./settings-card"
import { keyCardId, SETTINGS_IDS } from "./settings-nav"

type Source = "env" | "file" | null

/** Where a provider's settings come from, as the Settings loader gives them. Never the key. */
export type ProviderSettings = {
  id: ProviderId
  key: Source
  model: { source: Source; value: string | null }
  baseUrl: { source: Source; value: string | null } | null
}

/**
 * The keys (and for Ollama, the address) of the AI services added: the ones set
 * up, and the one being added. "Add provider" offers the rest. Only on the
 * computer Anvil runs on.
 */
export function ApiKeysSection({
  local,
  providers,
  setup,
  adder,
}: {
  local: boolean
  providers: ProviderSettings[]
  setup: AgentSetup
  adder: ProviderAdder
}) {
  const shown = providers.filter((p) => adder.shown.includes(p.id))
  return (
    <SettingsSection
      id={SETTINGS_IDS.apiKeys}
      title="API keys"
      description="Keys for the AI services you've added. They're saved in this computer's .env file, which git ignores, and never shown again."
      action={local && shown.length > 0 && <AddProviderButton shown={adder.shown} onAdd={adder.onAdd} />}
    >
      {!local ? (
        <SettingsCard
          title="Only on the computer Anvil runs on"
          description="API keys can only be seen and changed when Anvil is open on the computer it runs on (localhost)."
        />
      ) : shown.length === 0 ? (
        <SettingsCard
          title="No API keys yet"
          description="Claude Code needs none. To use another AI service, add it and paste its key here."
          aside={<AddProviderButton shown={adder.shown} onAdd={adder.onAdd} variant="default" />}
        />
      ) : (
        shown.map((settings) => {
          const ready = setup.providers[settings.id].ready
          // Not set up yet: it's the one being added, which can be called off.
          const onCancel = ready ? undefined : adder.onCancel
          return PROVIDERS[settings.id].keyEnv ? (
            <ProviderKeyCard key={settings.id} settings={settings} ready={ready} onCancel={onCancel} />
          ) : (
            <SelfHostedCard key={settings.id} settings={settings} ready={ready} onCancel={onCancel} />
          )
        })
      )}
    </SettingsSection>
  )
}

function formatUsd(n: number) {
  return `$${n.toFixed(2)}`
}

function KeyInfo({ info }: { info: KeyInfoData }) {
  const parts =
    info.models !== null
      ? [`${info.models} model${info.models === 1 ? "" : "s"} available`]
      : [
          info.usage !== null && `${formatUsd(info.usage)} used`,
          info.limit !== null ? `limit ${formatUsd(info.limit)}` : "no spending limit",
          info.freeTier && "free tier",
        ].filter(Boolean)
  return <p className="text-sm text-muted-foreground">{parts.join(" · ")}.</p>
}

/** The provider's models, for the model field's suggestions, loaded once it can list them. */
function useModelList(provider: ProviderId, enabled: boolean) {
  const models = useFetcher<typeof modelsLoader>()
  const loaded = useRef(false)
  useEffect(() => {
    if (!enabled || loaded.current) return
    loaded.current = true
    models.load(`/api/models/${provider}`)
  }, [enabled, provider, models])
  return {
    models: models.data?.models ?? [],
    error: models.data?.error ?? null,
    reload: () => models.load(`/api/models/${provider}`),
  }
}

function ModelOptions({ id, models }: { id: string; models: { id: string; name: string }[] }) {
  return (
    <datalist id={id}>
      {models.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </datalist>
  )
}

/** Calls off adding a provider that has no key yet. */
function CancelAdd({ onCancel }: { onCancel: () => void }) {
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
      <IconX />
      Cancel
    </Button>
  )
}

function ProviderKeyCard({
  settings,
  ready,
  onCancel,
}: {
  settings: ProviderSettings
  ready: boolean
  onCancel?: () => void
}) {
  const provider = PROVIDERS[settings.id]
  const fetcher = useFetcher<SettingsAction>()
  const { models } = useModelList(settings.id, ready)
  const keyForm = useRef<HTMLFormElement>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const busy = fetcher.state !== "idle"
  const pending = busy ? fetcher.formData?.get("intent") : null
  const fromEnv = settings.key === "env"
  const modelFromEnv = settings.model.source === "env"
  const ids = { key: `${settings.id}-key`, model: `${settings.id}-model`, list: `${settings.id}-models` }

  // Clear the key field once a key is saved, so it isn't left on screen.
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.intent === "save-key" && fetcher.data.ok) {
      keyForm.current?.reset()
    }
  }, [fetcher.state, fetcher.data])

  return (
    <SettingsCard
      id={keyCardId(settings.id)}
      title={
        <span className="flex flex-wrap items-center gap-2">
          {provider.name}
          {ready ? (
            <Badge variant="secondary">{fromEnv ? "Key set by environment variable" : "Key saved"}</Badge>
          ) : (
            <Badge variant="outline">No API key</Badge>
          )}
        </span>
      }
      description={`${provider.description} ${provider.billing}.`}
      aside={onCancel && <CancelAdd onCancel={onCancel} />}
    >
      <fetcher.Form ref={keyForm} method="post" className="flex flex-col gap-2">
        <input type="hidden" name="provider" value={settings.id} />
        <Label htmlFor={ids.key}>API key</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={ids.key}
            name="apiKey"
            type="password"
            autoComplete="off"
            spellCheck={false}
            disabled={fromEnv}
            placeholder={ready ? "•••••••• Paste a new key to replace it" : provider.keyPlaceholder}
            className="min-w-0 flex-1 font-mono"
          />
          <Button type="submit" name="intent" value="save-key" disabled={busy || fromEnv}>
            {pending === "save-key" ? <IconLoader2 className="animate-spin" /> : <IconKey />}
            {ready ? "Replace key" : "Save key"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {fromEnv ? (
            <>
              The key comes from the <code className="font-mono">{provider.keyEnv}</code> environment variable, which
              wins over Settings. Change or remove it where Anvil is started.
            </>
          ) : (
            <>
              Saved as <code className="font-mono">{provider.keyEnv}</code> in <code className="font-mono">.env</code>.
              It never leaves this computer except to {provider.name}.{" "}
              <a href={provider.keyUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                Create a key on {provider.name}
              </a>
              .
            </>
          )}
        </p>
      </fetcher.Form>

      {ready && (
        <div className="flex flex-wrap gap-2">
          <fetcher.Form method="post">
            <input type="hidden" name="provider" value={settings.id} />
            <Button type="submit" variant="outline" size="sm" name="intent" value="test-key" disabled={busy}>
              {pending === "test-key" ? <IconLoader2 className="animate-spin" /> : <IconPlugConnected />}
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

      {fetcher.data?.keyInfo && ["test-key", "save-key"].includes(fetcher.data.intent) && (
        <KeyInfo info={fetcher.data.keyInfo} />
      )}
      <ActionMessage result={fetcher.data} intents={["save-key", "remove-key", "test-key"]} />

      {ready && (
        <>
          <hr className="border-border" />
          <fetcher.Form method="post" className="flex flex-col gap-2">
            <input type="hidden" name="provider" value={settings.id} />
            <Label htmlFor={ids.model}>Default model</Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id={ids.model}
                name="model"
                list={ids.list}
                autoComplete="off"
                spellCheck={false}
                disabled={modelFromEnv}
                defaultValue={settings.model.value ?? ""}
                placeholder={provider.fallbackModel}
                className="min-w-0 flex-1 font-mono"
              />
              <Button type="submit" variant="outline" name="intent" value="save-model" disabled={busy || modelFromEnv}>
                {pending === "save-model" && <IconLoader2 className="animate-spin" />}
                Save model
              </Button>
            </div>
            <ModelOptions id={ids.list} models={models} />
            <p className="text-xs text-muted-foreground">
              {modelFromEnv
                ? `Set by the ${provider.modelEnv} environment variable.`
                : `Used unless you pick another model when you run a task. Leave empty for ${provider.fallbackModel}. The model must support tool calling.`}
            </p>
            <ActionMessage result={fetcher.data} intents={["save-model"]} />
          </fetcher.Form>
        </>
      )}

      <ConfirmRemove
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove the ${provider.name} API key?`}
        description={`Anvil deletes it from the .env file and stops offering ${provider.name} until you add a key again. The key itself still works on ${provider.name}: revoke it there if you no longer need it.`}
        confirmText="Remove key"
        onConfirm={() => fetcher.submit({ intent: "remove-key", provider: settings.id }, { method: "post" })}
      />
    </SettingsCard>
  )
}

/** A provider that runs on your own computer (Ollama): its address and the model to use. No key. */
function SelfHostedCard({
  settings,
  ready,
  onCancel,
}: {
  settings: ProviderSettings
  ready: boolean
  onCancel?: () => void
}) {
  const provider = PROVIDERS[settings.id]
  const fetcher = useFetcher<SettingsAction>()
  // Ollama lists its models without being set up: that's how you pick one.
  const { models, error, reload } = useModelList(settings.id, true)
  const busy = fetcher.state !== "idle"
  const pending = busy ? fetcher.formData?.get("intent") : null
  const urlFromEnv = settings.baseUrl?.source === "env"
  const modelFromEnv = settings.model.source === "env"
  const ids = { url: `${settings.id}-url`, model: `${settings.id}-model`, list: `${settings.id}-models` }

  return (
    <SettingsCard
      id={keyCardId(settings.id)}
      title={
        <span className="flex flex-wrap items-center gap-2">
          {provider.name}
          {ready ? <Badge variant="secondary">Connected</Badge> : <Badge variant="outline">Not connected</Badge>}
        </span>
      }
      description={`${provider.description} ${provider.billing}.`}
      aside={onCancel && <CancelAdd onCancel={onCancel} />}
    >
      <fetcher.Form method="post" className="flex flex-col gap-3">
        <input type="hidden" name="provider" value={settings.id} />
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.url}>Server address</Label>
          <Input
            id={ids.url}
            name="baseUrl"
            autoComplete="off"
            spellCheck={false}
            disabled={urlFromEnv}
            defaultValue={settings.baseUrl?.value ?? ""}
            placeholder={provider.baseUrl}
            className="font-mono"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.model}>Model</Label>
          <Input
            id={ids.model}
            name="model"
            list={ids.list}
            autoComplete="off"
            spellCheck={false}
            disabled={modelFromEnv}
            defaultValue={settings.model.value ?? ""}
            placeholder={models[0]?.id ?? "llama3.1"}
            onFocus={reload}
            className="font-mono"
          />
          <ModelOptions id={ids.list} models={models} />
          <p className="text-xs text-muted-foreground">
            {modelFromEnv ? (
              `Set by the ${provider.modelEnv} environment variable.`
            ) : error ? (
              error
            ) : models.length > 0 ? (
              `${models.length} model${models.length === 1 ? "" : "s"} installed. Pick one that supports tool calling, such as llama3.1, qwen3 or mistral-nemo.`
            ) : (
              <>
                No models yet. Install Ollama, then run <code className="font-mono">ollama pull llama3.1</code> in a
                terminal.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" name="intent" value="save-connection" disabled={busy || (urlFromEnv && modelFromEnv)}>
            {pending === "save-connection" ? <IconLoader2 className="animate-spin" /> : <IconPlugConnected />}
            {ready ? "Save" : "Connect"}
          </Button>
          {ready && (
            <Button type="submit" variant="outline" name="intent" value="test-key" disabled={busy}>
              {pending === "test-key" && <IconLoader2 className="animate-spin" />}
              Test connection
            </Button>
          )}
          {ready && !modelFromEnv && (
            <Button type="submit" variant="ghost" name="intent" value="remove-connection" disabled={busy}>
              <IconPlugConnectedX />
              Disconnect
            </Button>
          )}
          {!ready && (
            <Button
              variant="ghost"
              nativeButton={false}
              render={<a href={provider.keyUrl} target="_blank" rel="noreferrer" />}
            >
              <IconExternalLink />
              Get {provider.name}
            </Button>
          )}
        </div>
      </fetcher.Form>
      {fetcher.data?.keyInfo && ["test-key", "save-connection"].includes(fetcher.data.intent) && (
        <KeyInfo info={fetcher.data.keyInfo} />
      )}
      <ActionMessage result={fetcher.data} intents={["save-connection", "remove-connection", "test-key"]} />
    </SettingsCard>
  )
}
