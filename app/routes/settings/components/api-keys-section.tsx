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
import { useT } from "~/lib/i18n"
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
  const t = useT()
  const shown = providers.filter((p) => adder.shown.includes(p.id))
  return (
    <SettingsSection
      id={SETTINGS_IDS.apiKeys}
      title={t("apiKeys.title")}
      description={t("apiKeys.description")}
      action={local && shown.length > 0 && <AddProviderButton shown={adder.shown} onAdd={adder.onAdd} />}
    >
      {!local ? (
        <SettingsCard title={t("settings.onlyLocal")} description={t("apiKeys.notLocal")} />
      ) : shown.length === 0 ? (
        <SettingsCard
          title={t("apiKeys.noneTitle")}
          description={t("apiKeys.noneDescription")}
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
  const t = useT()
  const parts =
    info.models !== null
      ? [t("keyInfo.models", { count: info.models })]
      : [
          info.usage !== null && t("keyInfo.used", { amount: formatUsd(info.usage) }),
          info.limit !== null ? t("keyInfo.limit", { amount: formatUsd(info.limit) }) : t("keyInfo.noLimit"),
          info.freeTier && t("keyInfo.freeTier"),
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
  const t = useT()
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
      <IconX />
      {t("common.cancel")}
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
  const t = useT()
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
            <Badge variant="secondary">{fromEnv ? t("apiKeys.keyFromEnv") : t("apiKeys.keySaved")}</Badge>
          ) : (
            <Badge variant="outline">{t("apiKeys.noKey")}</Badge>
          )}
        </span>
      }
      description={`${t(`provider.${settings.id}.description`)} ${t(`provider.${settings.id}.billing`)}.`}
      aside={onCancel && <CancelAdd onCancel={onCancel} />}
    >
      <fetcher.Form ref={keyForm} method="post" className="flex flex-col gap-2">
        <input type="hidden" name="provider" value={settings.id} />
        <Label htmlFor={ids.key}>{t("apiKeys.keyLabel")}</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={ids.key}
            name="apiKey"
            type="password"
            autoComplete="off"
            spellCheck={false}
            disabled={fromEnv}
            placeholder={ready ? t("apiKeys.replacePlaceholder") : provider.keyPlaceholder}
            className="min-w-0 flex-1 font-mono"
          />
          <Button type="submit" name="intent" value="save-key" disabled={busy || fromEnv}>
            {pending === "save-key" ? <IconLoader2 className="animate-spin" /> : <IconKey />}
            {ready ? t("apiKeys.replace") : t("apiKeys.save")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {fromEnv
            ? t.rich("apiKeys.fromEnv", { env: <code className="font-mono">{provider.keyEnv}</code> })
            : t.rich("apiKeys.savedAs", {
                env: <code className="font-mono">{provider.keyEnv}</code>,
                file: <code className="font-mono">.env</code>,
                name: provider.name,
                link: (text) => (
                  <a href={provider.keyUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                    {text}
                  </a>
                ),
              })}
        </p>
      </fetcher.Form>

      {ready && (
        <div className="flex flex-wrap gap-2">
          <fetcher.Form method="post">
            <input type="hidden" name="provider" value={settings.id} />
            <Button type="submit" variant="outline" size="sm" name="intent" value="test-key" disabled={busy}>
              {pending === "test-key" ? <IconLoader2 className="animate-spin" /> : <IconPlugConnected />}
              {t("apiKeys.test")}
            </Button>
          </fetcher.Form>
          {!fromEnv && (
            <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => setConfirmRemove(true)}>
              <IconTrash />
              {t("apiKeys.remove")}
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
            <Label htmlFor={ids.model}>{t("apiKeys.defaultModel")}</Label>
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
                {t("apiKeys.saveModel")}
              </Button>
            </div>
            <ModelOptions id={ids.list} models={models} />
            <p className="text-xs text-muted-foreground">
              {modelFromEnv
                ? t("apiKeys.modelFromEnv", { env: provider.modelEnv })
                : t("apiKeys.modelHint", { model: provider.fallbackModel })}
            </p>
            <ActionMessage result={fetcher.data} intents={["save-model"]} />
          </fetcher.Form>
        </>
      )}

      <ConfirmRemove
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={t("apiKeys.removeTitle", { name: provider.name })}
        description={t("apiKeys.removeDescription", { name: provider.name })}
        confirmText={t("apiKeys.remove")}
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
  const t = useT()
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
          {ready ? (
            <Badge variant="secondary">{t("selfHosted.connected")}</Badge>
          ) : (
            <Badge variant="outline">{t("selfHosted.notConnected")}</Badge>
          )}
        </span>
      }
      description={`${t(`provider.${settings.id}.description`)} ${t(`provider.${settings.id}.billing`)}.`}
      aside={onCancel && <CancelAdd onCancel={onCancel} />}
    >
      <fetcher.Form method="post" className="flex flex-col gap-3">
        <input type="hidden" name="provider" value={settings.id} />
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.url}>{t("selfHosted.serverAddress")}</Label>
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
          <Label htmlFor={ids.model}>{t("selfHosted.model")}</Label>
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
            {modelFromEnv
              ? t("apiKeys.modelFromEnv", { env: provider.modelEnv })
              : error
                ? error
                : models.length > 0
                  ? t("selfHosted.installed", { count: models.length })
                  : t.rich("selfHosted.noModels", { code: (text) => <code className="font-mono">{text}</code> })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" name="intent" value="save-connection" disabled={busy || (urlFromEnv && modelFromEnv)}>
            {pending === "save-connection" ? <IconLoader2 className="animate-spin" /> : <IconPlugConnected />}
            {ready ? t("common.save") : t("selfHosted.connect")}
          </Button>
          {ready && (
            <Button type="submit" variant="outline" name="intent" value="test-key" disabled={busy}>
              {pending === "test-key" && <IconLoader2 className="animate-spin" />}
              {t("selfHosted.test")}
            </Button>
          )}
          {ready && !modelFromEnv && (
            <Button type="submit" variant="ghost" name="intent" value="remove-connection" disabled={busy}>
              <IconPlugConnectedX />
              {t("selfHosted.disconnect")}
            </Button>
          )}
          {!ready && (
            <Button
              variant="ghost"
              nativeButton={false}
              render={<a href={provider.keyUrl} target="_blank" rel="noreferrer" />}
            >
              <IconExternalLink />
              {t("selfHosted.get", { name: provider.name })}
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
