import { data } from "react-router"
import type { Route } from "./+types/route"

import { AppShell } from "~/components/app-shell/app-shell"
import { getClaudeInstall } from "~/lib/agents/claude-code.server"
import { getAgentSetup, isLocalUser, isSameOrigin } from "~/lib/agents/jobs.server"
import {
  checkOpenRouterKey,
  FALLBACK_MODEL,
  getOpenRouterConfig,
  getOpenRouterSources,
  isModelId,
  type OpenRouterKeyInfo,
} from "~/lib/agents/openrouter.server"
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
import { StorageSection } from "./components/storage-section"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Settings · Anvil" }]
}

export async function loader({ request }: Route.LoaderArgs) {
  const local = isLocalUser(request)
  const sources = local ? getOpenRouterSources() : null
  const stats = getStorageStats()
  return {
    local,
    setup: await getAgentSetup(request),
    claude: local ? await getClaudeInstall() : null,
    /** Where the OpenRouter settings come from. Never the key itself. Local user only. */
    openrouter: sources && { keySource: sources.key, model: sources.model, fallbackModel: FALLBACK_MODEL },
    // The file's location is only shown on the computer it's on.
    storage: { ...stats, path: local ? stats.path : null },
  }
}

export type SettingsAction = {
  intent: string
  ok: boolean
  message: string
  /** From "Test key" and saving a key: what OpenRouter says about it. */
  keyInfo?: OpenRouterKeyInfo
}

const AGENT_INTENTS = new Set(["save-openrouter-key", "remove-openrouter-key", "save-openrouter-model", "test-openrouter-key"])

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`
}

export async function action({ request }: Route.ActionArgs): Promise<SettingsAction> {
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 })
  const form = await request.formData()
  const intent = String(form.get("intent") ?? "")
  // API keys are only seen and changed on the computer Anvil runs on.
  if (AGENT_INTENTS.has(intent) && !isLocalUser(request)) throw data("Not found", { status: 404 })
  const reply = (ok: boolean, message: string, extra?: Partial<SettingsAction>) => ({ intent, ok, message, ...extra })

  switch (intent) {
    case "save-openrouter-key": {
      if (getOpenRouterSources().key === "env") {
        return reply(false, "The key comes from the OPENROUTER_API_KEY environment variable. Change it there.")
      }
      const apiKey = String(form.get("apiKey") ?? "").trim()
      if (!apiKey) return reply(false, "Paste your OpenRouter API key first.")
      if (!isSafeEnvValue(apiKey)) return reply(false, "That doesn't look like an API key. Copy it again from OpenRouter.")
      const check = await checkOpenRouterKey(apiKey)
      if (!check.ok && check.reason === "invalid") return reply(false, `${check.message} Nothing was saved.`)
      writeEnvFile({ OPENROUTER_API_KEY: apiKey })
      return check.ok
        ? reply(true, "Key saved. OpenRouter accepted it.", { keyInfo: check.info })
        : reply(true, `Key saved, but it wasn't checked: ${check.message}`)
    }

    case "remove-openrouter-key": {
      if (getOpenRouterSources().key === "env") {
        return reply(false, "The key comes from the OPENROUTER_API_KEY environment variable. Remove it there.")
      }
      writeEnvFile({ OPENROUTER_API_KEY: null })
      return reply(true, "Key removed from the .env file.")
    }

    case "save-openrouter-model": {
      if (getOpenRouterSources().model.source === "env") {
        return reply(false, "The model comes from the OPENROUTER_MODEL environment variable. Change it there.")
      }
      const model = String(form.get("model") ?? "").trim()
      if (model && !isModelId(model)) return reply(false, 'Model ids look like "vendor/model", e.g. anthropic/claude-sonnet-5.5.')
      writeEnvFile({ OPENROUTER_MODEL: model || null })
      return reply(true, model ? `Default model set to ${model}.` : `Default model reset to ${FALLBACK_MODEL}.`)
    }

    case "test-openrouter-key": {
      const config = getOpenRouterConfig()
      if (!config) return reply(false, "No OpenRouter API key is set.")
      const check = await checkOpenRouterKey(config.apiKey)
      return check.ok ? reply(true, "OpenRouter accepted the key.", { keyInfo: check.info }) : reply(false, check.message)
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
  const { local, setup, claude, openrouter, storage } = loaderData

  return (
    <AppShell crumbs={[{ label: "Settings" }]}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <header>
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Set up the AI agents and their API keys, and manage the data Anvil keeps on this machine.
          </p>
        </header>
        <AgentsSection local={local} setup={setup} claude={claude} openrouter={openrouter} />
        <StorageSection local={local} storage={storage} />
      </div>
    </AppShell>
  )
}
