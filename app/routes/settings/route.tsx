import { useEffect } from "react"
import { data, redirect } from "react-router"
import type { Route } from "./+types/route"

import { FAREWELL_PARAM } from "~/lib/farewell"
import { AppShell } from "~/components/app-shell/app-shell"
import { getClaudeInstall } from "~/lib/agents/claude-code.server"
import { isAnyChatRunning } from "~/lib/agents/claude-chat.server"
import { getAgentSetup, isAnyAgentJobRunning, isLocalUser, isSameOrigin } from "~/lib/agents/jobs.server"
import { isModelId, isProviderId, PROVIDER_IDS, PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import {
  checkProvider,
  deleteSavedProviderSettings,
  getProviderConfig,
  getProviderSources,
  isBaseUrl,
  providersWithSavedSettings,
  type CheckResult,
  type KeyInfo,
} from "~/lib/agents/providers.server"
import {
  clearResumeImport,
  compactDatabase,
  deleteAllChats,
  deleteAllData,
  deleteArchivedApplications,
  getAllowEstimates,
  getStatusLayout,
  getLanguage,
  getStorageStats,
  getTimeZoneSetting,
  resetUserSettings,
} from "~/lib/db/index.server"
import { isSafeEnvValue, writeEnvFile } from "~/lib/env-file.server"
import { formatBytes } from "~/lib/format-bytes"
import { createTranslator, useT, type Translator } from "~/lib/i18n"
import { useClaudeChatAvailable } from "~/components/app-shell/claude-chat"
import { AgentsSection } from "./components/agents-section"
import { GeneralSection } from "./components/general-section"
import { ApiKeysSection } from "./components/api-keys-section"
import { useAddingProvider, useRevealAdding } from "./components/add-provider"
import { SettingsNav, settingsNav } from "./components/settings-nav"
import { DangerZoneSection } from "./components/danger-zone-section"
import { StorageSection } from "./components/storage-section"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Settings · Anvil" }]
}

export async function loader({ request }: Route.LoaderArgs) {
  const local = isLocalUser(request)
  const stats = getStorageStats()
  return {
    local,
    setup: await getAgentSetup(request),
    claude: local ? await getClaudeInstall() : null,
    /** Where each provider's settings come from. Never a key itself. Local user only. */
    providers: local ? PROVIDER_IDS.map((id) => ({ id, ...getProviderSources(id) })) : [],
    /** The providers with a key, model or address saved in .env, for Danger zone → Delete API keys. Local user only. */
    savedKeys: local ? providersWithSavedSettings() : [],
    timeZone: getTimeZoneSetting(),
    allowEstimates: getAllowEstimates(),
    statusLayout: getStatusLayout(),
    // The file's location is only shown on the computer it's on.
    storage: { ...stats, path: local ? stats.path : null },
  }
}

export type SettingsAction = {
  intent: string
  ok: boolean
  message: string
  /** From "Test" and saving a key: what the provider says about it. */
  keyInfo?: KeyInfo
}

const AGENT_INTENTS = new Set([
  "save-key",
  "remove-key",
  "save-model",
  "test-key",
  "save-connection",
  "remove-connection",
  "delete-keys",
])

/** A failed provider check, worded in the interface language. */
function checkMessage(t: Translator, id: ProviderId, check: Extract<CheckResult, { ok: false }>): string {
  const name = PROVIDERS[id].name
  if (check.reason === "invalid") return t("check.invalid", { name })
  if (check.reason === "status") return t("check.status", { name, status: check.status ?? "" })
  return id === "ollama" ? t("check.ollamaUnreachable", { url: check.url }) : t("check.unreachable", { name })
}

/** The provider a form is about, or a 400. */
function providerOf(form: FormData): { id: ProviderId; provider: (typeof PROVIDERS)[ProviderId] } {
  const id = form.get("provider")
  if (!isProviderId(id)) throw data("Unknown provider", { status: 400 })
  return { id, provider: PROVIDERS[id] }
}

export async function action({ request }: Route.ActionArgs): Promise<SettingsAction> {
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 })
  const form = await request.formData()
  const intent = String(form.get("intent") ?? "")
  // API keys are only seen and changed on the computer Anvil runs on.
  if (AGENT_INTENTS.has(intent) && !isLocalUser(request)) throw data("Not found", { status: 404 })
  const reply = (ok: boolean, message: string, extra?: Partial<SettingsAction>) => ({ intent, ok, message, ...extra })
  const t = createTranslator(getLanguage())

  switch (intent) {
    case "save-key": {
      const { id, provider } = providerOf(form)
      if (!provider.keyEnv) throw data("No key for this provider", { status: 400 })
      if (getProviderSources(id).key === "env") {
        return reply(false, t("messages.keyFromEnvChange", { env: provider.keyEnv }))
      }
      const apiKey = String(form.get("apiKey") ?? "").trim()
      if (!apiKey) return reply(false, t("messages.pasteKey", { name: provider.name }))
      if (!isSafeEnvValue(apiKey)) return reply(false, t("messages.badKey", { name: provider.name }))
      const check = await checkProvider(id, apiKey)
      if (!check.ok && check.reason === "invalid") {
        return reply(false, t("messages.notSaved", { message: checkMessage(t, id, check) }))
      }
      writeEnvFile({ [provider.keyEnv]: apiKey })
      return check.ok
        ? reply(true, t("messages.keySavedAccepted", { name: provider.name }), { keyInfo: check.info })
        : reply(true, t("messages.keySavedUnchecked", { message: checkMessage(t, id, check) }))
    }

    case "remove-key": {
      const { id, provider } = providerOf(form)
      if (!provider.keyEnv) throw data("No key for this provider", { status: 400 })
      if (getProviderSources(id).key === "env") {
        return reply(false, t("messages.keyFromEnvRemove", { env: provider.keyEnv }))
      }
      writeEnvFile({ [provider.keyEnv]: null })
      return reply(true, t("messages.keyRemoved"))
    }

    case "save-model": {
      const { id, provider } = providerOf(form)
      if (getProviderSources(id).model.source === "env") {
        return reply(false, t("messages.modelFromEnvChange", { env: provider.modelEnv }))
      }
      const model = String(form.get("model") ?? "").trim()
      if (model && !isModelId(model)) return reply(false, t("messages.badModel"))
      writeEnvFile({ [provider.modelEnv]: model || null })
      return reply(
        true,
        model ? t("messages.modelSet", { model }) : t("messages.modelReset", { model: provider.fallbackModel }),
      )
    }

    case "test-key": {
      const { id, provider } = providerOf(form)
      const config = getProviderConfig(id)
      if (!config) return reply(false, t("messages.notSetUp", { name: provider.name }))
      const check = await checkProvider(id, config.apiKey, config.baseUrl)
      return check.ok
        ? reply(
            true,
            provider.keyEnv ? t("messages.keyAccepted", { name: provider.name }) : t("messages.answered", { name: provider.name }),
            { keyInfo: check.info },
          )
        : reply(false, checkMessage(t, id, check))
    }

    // A provider you host yourself (Ollama): its address and the model to use. No key.
    case "save-connection": {
      const { id, provider } = providerOf(form)
      if (!provider.urlEnv) throw data("Not a self-hosted provider", { status: 400 })
      const sources = getProviderSources(id)
      const baseUrl = String(form.get("baseUrl") ?? "").trim().replace(/\/+$/, "")
      const model = String(form.get("model") ?? "").trim()
      if (baseUrl && (!isBaseUrl(baseUrl) || !isSafeEnvValue(baseUrl))) {
        return reply(false, t("messages.badAddress"))
      }
      if (!model) return reply(false, t("messages.pickModel", { name: provider.name }))
      if (!isModelId(model)) return reply(false, t("messages.badModelName"))
      const changes: Record<string, string | null> = {}
      if (sources.baseUrl?.source !== "env") changes[provider.urlEnv] = baseUrl && baseUrl !== provider.baseUrl ? baseUrl : null
      if (sources.model.source !== "env") changes[provider.modelEnv] = model
      writeEnvFile(changes)
      const check = await checkProvider(id, null, baseUrl || provider.baseUrl)
      return check.ok
        ? reply(true, t("messages.connected", { name: provider.name, model }), { keyInfo: check.info })
        : reply(true, t("messages.savedButUnreachable", { message: checkMessage(t, id, check) }))
    }

    case "remove-connection": {
      const { id, provider } = providerOf(form)
      if (!provider.urlEnv) throw data("Not a self-hosted provider", { status: 400 })
      const sources = getProviderSources(id)
      if (sources.model.source === "env") {
        return reply(false, t("messages.modelFromEnvRemove", { env: provider.modelEnv }))
      }
      writeEnvFile({ [provider.modelEnv]: null, ...(sources.baseUrl?.source !== "env" && { [provider.urlEnv]: null }) })
      return reply(true, t("messages.disconnected", { name: provider.name }))
    }

    case "compact": {
      const saved = compactDatabase()
      return reply(true, saved > 0 ? t("messages.compacted", { size: formatBytes(saved) }) : t("messages.alreadyCompact"))
    }

    case "delete-chats":
      return reply(true, t("messages.chatsDeleted", { count: deleteAllChats() }))

    case "delete-archived":
      return reply(true, t("messages.archivedDeleted", { count: deleteArchivedApplications() }))

    case "discard-import":
      return reply(true, clearResumeImport() ? t("messages.importDiscarded") : t("messages.noImport"))

    // Danger zone: every provider's key, model and address saved in .env.
    case "delete-keys": {
      // A running provider task would lose its key halfway.
      if (isAnyAgentJobRunning()) return reply(false, t("messages.busyDeleteKeys"))
      const count = providersWithSavedSettings().length
      deleteSavedProviderSettings()
      return reply(true, t("messages.keysDeleted", { count }))
    }

    // Danger zone: Settings → General, the chat's options and the language, back to the defaults.
    case "reset-settings":
      return reply(true, t("messages.settingsReset", { count: resetUserSettings() }))

    case "delete-everything":
      if (form.get("confirm") !== "DELETE") return reply(false, t("messages.typeDelete"))
      // Claude's work writes to the profile it started in, which may be one this deletes.
      if (isAnyChatRunning() || isAnyAgentJobRunning()) return reply(false, t("messages.busyDelete"))
      deleteAllData()
      // Anvil is a fresh install again: start over from the home page, which says goodbye (FarewellDialog).
      throw redirect(`/?${FAREWELL_PARAM}`)

    default:
      throw data("Unknown intent", { status: 400 })
  }
}

export default function SettingsPage({ loaderData }: Route.ComponentProps) {
  const t = useT()
  const { local, setup, claude, providers, savedKeys, storage, timeZone, allowEstimates, statusLayout } = loaderData
  const { adding, start, cancel } = useAddingProvider()
  // Only the providers set up, and the one being added, are on the page. "Add provider" offers the rest.
  const shown = PROVIDER_IDS.filter((id) => setup.providers[id].ready || id === adding)
  const addingReady = adding !== null && setup.providers[adding].ready
  useRevealAdding(addingReady ? null : adding)
  // Its key is saved: it's simply set up now.
  useEffect(() => {
    if (addingReady) cancel()
  }, [addingReady])
  const adder = { shown, adding, onAdd: start, onCancel: cancel }
  const chatAvailable = useClaudeChatAvailable()

  return (
    <AppShell crumbs={[{ label: t("settings.title") }]}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-x-10 gap-y-4 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
        <SettingsNav groups={settingsNav(t, local, shown, chatAvailable)} className="lg:pt-1" />
        <div className="flex min-w-0 flex-col gap-8">
          <header>
            <h1 className="text-2xl font-semibold">{t("settings.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("settings.intro")}</p>
          </header>
          <GeneralSection timeZone={timeZone} allowEstimates={allowEstimates} statusLayout={statusLayout} />
          <AgentsSection local={local} setup={setup} claude={claude} providers={providers} adder={adder} />
          <ApiKeysSection local={local} providers={providers} setup={setup} adder={adder} />
          <StorageSection local={local} storage={storage} />
          <DangerZoneSection local={local} storage={storage} savedKeys={savedKeys} />
        </div>
      </div>
    </AppShell>
  )
}
