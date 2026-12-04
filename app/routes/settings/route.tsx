import { useEffect } from "react"
import { data } from "react-router"
import type { Route } from "./+types/route"

import { AppShell } from "~/components/app-shell/app-shell"
import { getClaudeInstall } from "~/lib/agents/claude-code.server"
import { getAgentSetup, isLocalUser, isSameOrigin } from "~/lib/agents/jobs.server"
import { isModelId, isProviderId, PROVIDER_IDS, PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import {
  checkProvider,
  getProviderConfig,
  getProviderSources,
  isBaseUrl,
  type KeyInfo,
} from "~/lib/agents/providers.server"
import {
  clearResumeImport,
  compactDatabase,
  deleteAllChats,
  deleteAllData,
  deleteArchivedApplications,
  getStorageStats,
} from "~/lib/db/index.server"
import { isSafeEnvValue, writeEnvFile } from "~/lib/env-file.server"
import { formatBytes } from "~/lib/format-bytes"
import { AgentsSection } from "./components/agents-section"
import { ApiKeysSection } from "./components/api-keys-section"
import { useAddingProvider, useRevealAdding } from "./components/add-provider"
import { SettingsNav, settingsNav } from "./components/settings-nav"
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

const AGENT_INTENTS = new Set(["save-key", "remove-key", "save-model", "test-key", "save-connection", "remove-connection"])

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`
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

  switch (intent) {
    case "save-key": {
      const { id, provider } = providerOf(form)
      if (!provider.keyEnv) throw data("No key for this provider", { status: 400 })
      if (getProviderSources(id).key === "env") {
        return reply(false, `The key comes from the ${provider.keyEnv} environment variable. Change it there.`)
      }
      const apiKey = String(form.get("apiKey") ?? "").trim()
      if (!apiKey) return reply(false, `Paste your ${provider.name} API key first.`)
      if (!isSafeEnvValue(apiKey)) return reply(false, `That doesn't look like an API key. Copy it again from ${provider.name}.`)
      const check = await checkProvider(id, apiKey)
      if (!check.ok && check.reason === "invalid") return reply(false, `${check.message} Nothing was saved.`)
      writeEnvFile({ [provider.keyEnv]: apiKey })
      return check.ok
        ? reply(true, `Key saved. ${provider.name} accepted it.`, { keyInfo: check.info })
        : reply(true, `Key saved, but it wasn't checked: ${check.message}`)
    }

    case "remove-key": {
      const { id, provider } = providerOf(form)
      if (!provider.keyEnv) throw data("No key for this provider", { status: 400 })
      if (getProviderSources(id).key === "env") {
        return reply(false, `The key comes from the ${provider.keyEnv} environment variable. Remove it there.`)
      }
      writeEnvFile({ [provider.keyEnv]: null })
      return reply(true, "Key removed from the .env file.")
    }

    case "save-model": {
      const { id, provider } = providerOf(form)
      if (getProviderSources(id).model.source === "env") {
        return reply(false, `The model comes from the ${provider.modelEnv} environment variable. Change it there.`)
      }
      const model = String(form.get("model") ?? "").trim()
      if (model && !isModelId(model)) return reply(false, "That isn't a model id. Copy it from the list of models.")
      writeEnvFile({ [provider.modelEnv]: model || null })
      return reply(true, model ? `Default model set to ${model}.` : `Default model reset to ${provider.fallbackModel}.`)
    }

    case "test-key": {
      const { id, provider } = providerOf(form)
      const config = getProviderConfig(id)
      if (!config) return reply(false, `${provider.name} isn't set up yet.`)
      const check = await checkProvider(id, config.apiKey, config.baseUrl)
      return check.ok
        ? reply(true, provider.keyEnv ? `${provider.name} accepted the key.` : `${provider.name} answered.`, {
            keyInfo: check.info,
          })
        : reply(false, check.message)
    }

    // A provider you host yourself (Ollama): its address and the model to use. No key.
    case "save-connection": {
      const { id, provider } = providerOf(form)
      if (!provider.urlEnv) throw data("Not a self-hosted provider", { status: 400 })
      const sources = getProviderSources(id)
      const baseUrl = String(form.get("baseUrl") ?? "").trim().replace(/\/+$/, "")
      const model = String(form.get("model") ?? "").trim()
      if (baseUrl && (!isBaseUrl(baseUrl) || !isSafeEnvValue(baseUrl))) {
        return reply(false, "The address should look like http://localhost:11434/v1.")
      }
      if (!model) return reply(false, `Pick the ${provider.name} model to use.`)
      if (!isModelId(model)) return reply(false, "That isn't a model name. Pick one from the list.")
      const changes: Record<string, string | null> = {}
      if (sources.baseUrl?.source !== "env") changes[provider.urlEnv] = baseUrl && baseUrl !== provider.baseUrl ? baseUrl : null
      if (sources.model.source !== "env") changes[provider.modelEnv] = model
      writeEnvFile(changes)
      const check = await checkProvider(id, null, baseUrl || provider.baseUrl)
      return check.ok
        ? reply(true, `Connected. ${provider.name} will use ${model}.`, { keyInfo: check.info })
        : reply(true, `Saved, but ${check.message}`)
    }

    case "remove-connection": {
      const { id, provider } = providerOf(form)
      if (!provider.urlEnv) throw data("Not a self-hosted provider", { status: 400 })
      const sources = getProviderSources(id)
      if (sources.model.source === "env") {
        return reply(false, `The model comes from the ${provider.modelEnv} environment variable. Remove it there.`)
      }
      writeEnvFile({ [provider.modelEnv]: null, ...(sources.baseUrl?.source !== "env" && { [provider.urlEnv]: null }) })
      return reply(true, `${provider.name} disconnected. Your models stay installed in ${provider.name}.`)
    }

    case "compact": {
      const saved = compactDatabase()
      return reply(true, saved > 0 ? `Database compacted: ${formatBytes(saved)} freed.` : "Database compacted. It was already tight.")
    }

    case "delete-chats":
      return reply(true, `Deleted ${plural(deleteAllChats(), "chat")}.`)

    case "delete-archived":
      return reply(true, `Deleted ${plural(deleteArchivedApplications(), "archived application")}.`)

    case "discard-import":
      return reply(true, clearResumeImport() ? "Pending import discarded." : "There was no pending import.")

    case "delete-everything":
      if (form.get("confirm") !== "DELETE") return reply(false, "Type DELETE to confirm.")
      deleteAllData()
      return reply(true, "All your data was deleted. Anvil is empty again.")

    default:
      throw data("Unknown intent", { status: 400 })
  }
}

export default function SettingsPage({ loaderData }: Route.ComponentProps) {
  const { local, setup, claude, providers, storage } = loaderData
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

  return (
    <AppShell crumbs={[{ label: "Settings" }]}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-x-10 gap-y-4 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
        <SettingsNav groups={settingsNav(local, shown)} className="lg:pt-1" />
        <div className="flex min-w-0 flex-col gap-8">
          <header>
            <h1 className="text-2xl font-semibold">Settings</h1>
            <p className="text-sm text-muted-foreground">
              See which AI agents are ready, connect AI services with their API keys, and manage the data Anvil keeps on this machine.
            </p>
          </header>
          <AgentsSection local={local} setup={setup} claude={claude} providers={providers} adder={adder} />
          <ApiKeysSection local={local} providers={providers} setup={setup} adder={adder} />
          <StorageSection local={local} storage={storage} />
        </div>
      </div>
    </AppShell>
  )
}
