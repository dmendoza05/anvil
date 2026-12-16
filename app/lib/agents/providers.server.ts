/**
 * Runs a task with a model from one of the providers in providers.ts (OpenRouter,
 * OpenAI, Gemini, Grok, DeepSeek, Ollama…), for anyone without Claude Code, or
 * as well as it. Anvil plays the agent itself: it sends the task's prompt and the
 * same Anvil tools Claude Code gets (TOOLS) to the provider's OpenAI-compatible
 * chat-completions API, runs the tools the model calls, and repeats until the
 * model answers without one.
 *
 * Keys and settings come from the environment or a .env file in the Anvil folder
 * (re-read on every check, so adding one needs no restart). The Settings page
 * writes them there. Keys stay on the server: the browser only ever learns that
 * one is set.
 */
import fs from "node:fs"
import path from "node:path"
import { z } from "zod"

import {
  ANVIL_TOOLS,
  anvilInstructions,
  callAnvilTool,
  type AnvilTool,
  type AnvilToolName,
} from "~/lib/anvil-tools.server"
import { SKILL } from "~/lib/claude-prompts"
import { readEnvFile, writeEnvFile } from "~/lib/env-file.server"
import type { AgentTask, JobReporter } from "./jobs.server"
import { promptFor, skillFor, stepLabel, TOOLS } from "./jobs.server"
import { isModelId, PROVIDERS, type ProviderId } from "./providers"

/** The most model turns in one run: plenty for read, draft, check, save. */
const MAX_TURNS = 40

type Source = "env" | "file" | null

/** A setting's value and where it comes from: an environment variable (which wins), the .env file, or nowhere. */
function lookup(name: string | undefined, file: Record<string, string | undefined>): { source: Source; value: string | null } {
  if (!name) return { source: null, value: null }
  const env = process.env[name]?.trim()
  if (env) return { source: "env", value: env }
  const saved = file[name]?.trim()
  if (saved) return { source: "file", value: saved }
  return { source: null, value: null }
}

/** An http(s) URL, without a trailing slash. */
export function isBaseUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === "http:" || url.protocol === "https:") && value.length <= 300
  } catch {
    return false
  }
}

export type ProviderConfig = { apiKey: string | null; baseUrl: string; defaultModel: string }

/**
 * What a run needs, or null when the provider isn't set up: a key, or for
 * Ollama (no key) a model chosen in Settings.
 */
export function getProviderConfig(id: ProviderId): ProviderConfig | null {
  const provider = PROVIDERS[id]
  const file = readEnvFile()
  const key = lookup(provider.keyEnv ?? undefined, file).value
  const model = lookup(provider.modelEnv, file).value
  const url = lookup(provider.urlEnv, file).value
  const defaultModel = model && isModelId(model) ? model : provider.fallbackModel
  if (provider.keyEnv ? !key : !defaultModel) return null
  return {
    apiKey: key,
    baseUrl: (url && isBaseUrl(url) ? url : provider.baseUrl).replace(/\/+$/, ""),
    defaultModel,
  }
}

export type ProviderSources = {
  key: Source
  model: { source: Source; value: string | null }
  /** Only for a provider you host yourself. */
  baseUrl: { source: Source; value: string | null } | null
}

/** Every variable a provider reads: its key, model and (self-hosted) address. */
function providerVarNames(): string[] {
  return Object.values(PROVIDERS).flatMap((p) => [p.keyEnv, p.modelEnv, p.urlEnv].filter((n): n is string => Boolean(n)))
}

/**
 * Which providers have something saved in .env by the Settings page (a key, a
 * model, an address), for Danger zone → Delete API keys. Environment variables
 * set outside Anvil don't count: Anvil can't remove them.
 */
export function providersWithSavedSettings(): ProviderId[] {
  const file = readEnvFile()
  return (Object.keys(PROVIDERS) as ProviderId[]).filter((id) => {
    const p = PROVIDERS[id]
    return [p.keyEnv, p.modelEnv, p.urlEnv].some((name) => name && file[name]?.trim())
  })
}

/** Removes every provider's key, model and address from .env. Other lines in it stay. */
export function deleteSavedProviderSettings() {
  writeEnvFile(Object.fromEntries(providerVarNames().map((name) => [name, null])))
}

/** Where each setting comes from, for the Settings page. Never the key. */
export function getProviderSources(id: ProviderId): ProviderSources {
  const provider = PROVIDERS[id]
  const file = readEnvFile()
  return {
    key: lookup(provider.keyEnv ?? undefined, file).source,
    model: lookup(provider.modelEnv, file),
    baseUrl: provider.urlEnv ? lookup(provider.urlEnv, file) : null,
  }
}

function headersFor(id: ProviderId, apiKey: string | null): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  // Anthropic's own endpoints (the model list) want its headers; the chat endpoint takes either.
  if (id === "anthropic" && apiKey) Object.assign(headers, { "x-api-key": apiKey, "anthropic-version": "2023-06-01" })
  if (id === "openrouter") headers["X-Title"] = "Anvil"
  return headers
}

export type KeyInfo = {
  /** Credits used, in US dollars. OpenRouter only. */
  usage: number | null
  /** The key's spending limit in US dollars, or null for none. OpenRouter only. */
  limit: number | null
  freeTier: boolean
  /** How many models the key (or Ollama server) can use. */
  models: number | null
}

/**
 * "invalid": the key was refused. "unreachable": the service couldn't be reached
 * (url is where it was tried). "status": it answered with an error (status).
 * `message` is the English wording; the Settings page words it in its language.
 */
export type CheckResult =
  | { ok: true; info: KeyInfo }
  | { ok: false; reason: "invalid" | "unreachable" | "status"; message: string; url: string; status?: number }

/**
 * Asks a provider whether it accepts a key (or, for Ollama, whether its server
 * answers). "unreachable" means the check couldn't be made, not that the key is wrong.
 */
export async function checkProvider(id: ProviderId, apiKey: string | null, baseUrl?: string): Promise<CheckResult> {
  const provider = PROVIDERS[id]
  const root = (baseUrl ?? provider.baseUrl).replace(/\/+$/, "")
  const url = id === "openrouter" ? `${root}/key` : `${root}/models`
  let res: Response
  try {
    res = await fetch(url, { headers: headersFor(id, apiKey), signal: AbortSignal.timeout(10_000) })
  } catch {
    return {
      ok: false,
      reason: "unreachable",
      url: root,
      message:
        id === "ollama"
          ? `Couldn't reach Ollama at ${root}. Is it running? Start it with "ollama serve".`
          : `Couldn't reach ${provider.name} to check the key.`,
    }
  }
  // Gemini answers a bad key with 400.
  if (res.status === 401 || res.status === 403 || (id === "gemini" && res.status === 400)) {
    return { ok: false, reason: "invalid", url: root, message: `${provider.name} didn't accept this API key.` }
  }
  if (!res.ok) {
    return {
      ok: false,
      reason: "status",
      url: root,
      status: res.status,
      message: `${provider.name} answered ${res.status} when checking.`,
    }
  }
  const body = (await res.json().catch(() => null)) as {
    data?: unknown
    models?: unknown
  } | null
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)
  if (id === "openrouter") {
    const data = (body?.data ?? {}) as { usage?: unknown; limit?: unknown; is_free_tier?: unknown }
    return { ok: true, info: { usage: num(data.usage), limit: num(data.limit), freeTier: data.is_free_tier === true, models: null } }
  }
  const count = Array.isArray(body?.data) ? body.data.length : null
  return { ok: true, info: { usage: null, limit: null, freeTier: false, models: count } }
}

// ---------- models ----------

export type ProviderModel = { id: string; name: string; promptPerMillion: number | null }

const modelCache = new Map<ProviderId, { at: number; list: ProviderModel[] }>()

/** Model ids that are plainly not for chat: embeddings, speech, images, moderation. */
const NOT_CHAT = /embed|tts|whisper|dall-e|moderation|transcribe|realtime|audio|image|search-preview|davinci|babbage|aqa/i

/**
 * The provider's models, for the model picker: OpenRouter's that can call tools
 * (with prices), everyone else's chat models. Cached for an hour, Ollama's for a
 * few seconds (you may have just pulled one).
 */
export async function listProviderModels(id: ProviderId): Promise<ProviderModel[]> {
  const cached = modelCache.get(id)
  const ttl = id === "ollama" ? 5_000 : 60 * 60 * 1000
  if (cached && Date.now() - cached.at < ttl) return cached.list

  const config = getProviderConfig(id)
  const root = config?.baseUrl ?? PROVIDERS[id].baseUrl
  const res = await fetch(`${root}/models`, {
    headers: headersFor(id, config?.apiKey ?? null),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`${PROVIDERS[id].name} answered ${res.status}`)
  const body = (await res.json()) as {
    data?: {
      id: string
      name?: string
      display_name?: string
      pricing?: { prompt?: string }
      supported_parameters?: string[]
    }[]
  }
  const list = (body.data ?? [])
    .filter((m) =>
      id === "openrouter"
        ? m.supported_parameters?.includes("tools") && !m.id.endsWith(":batch")
        : !NOT_CHAT.test(m.id),
    )
    .map((m) => {
      const price = Number(m.pricing?.prompt)
      // Gemini lists "models/gemini-…"; its chat endpoint takes the id either way.
      const modelId = m.id.replace(/^models\//, "")
      return {
        id: modelId,
        name: m.name ?? m.display_name ?? modelId,
        promptPerMillion: id === "openrouter" && Number.isFinite(price) ? price * 1_000_000 : null,
      }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
  modelCache.set(id, { at: Date.now(), list })
  return list
}

// ---------- the agent loop ----------

type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } }
type Message =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string }

type ToolResult = { text: string; error: boolean }

/** Reads a file of the resume-builder skill: the stand-in for Claude Code's Read tool. */
function readGuide(skill: string, file: string | undefined): ToolResult {
  const root = path.join(process.cwd(), skill)
  try {
    if (!file) {
      const files = (fs.readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith(".md")).sort()
      return { text: `Files you can read:\n${files.join("\n")}`, error: false }
    }
    const target = fs.realpathSync(path.resolve(root, file))
    if (!target.startsWith(fs.realpathSync(root) + path.sep) || !target.endsWith(".md")) {
      return { text: "Only the skill's .md files can be read. Call read_guide without a path to list them.", error: true }
    }
    return { text: fs.readFileSync(target, "utf8").slice(0, 100_000), error: false }
  } catch {
    return { text: "No such file. Call read_guide without a path to list the files.", error: true }
  }
}

function schemaOf(shape: z.ZodRawShape | undefined) {
  const { $schema: _drop, ...schema } = z.toJSONSchema(z.object(shape ?? {})) as Record<string, unknown>
  return schema
}

function toolsFor(task: AgentTask) {
  const anvil = TOOLS[task.kind].map((name) => {
    const def = ANVIL_TOOLS[name] as AnvilTool
    return { type: "function", function: { name, description: def.description, parameters: schemaOf(def.input) } }
  })
  const guide = {
    type: "function",
    function: {
      name: "read_guide",
      description:
        task.kind.startsWith("cover-letter")
          ? "Read the cover-letter-generator skill, the cover-letter guide Anvil follows. Call it without a path to list its files, then read SKILL.md, SOURCE.md and references/humanizer.md."
          : "Read the resume-builder skill, the resume-writing guide Anvil follows. Call it without a path to list its files, then read SKILL.md and the references it points to.",
      parameters: schemaOf({ path: z.string().optional().describe('A path inside the skill folder, e.g. "SKILL.md"') }),
    },
  }
  return [...anvil, guide]
}

function systemPrompt(task: AgentTask): string {
  return [
    anvilInstructions(SKILL),
    "",
    `Where the instructions say to read files in ${skillFor(task)}, use the read_guide tool with a path relative to that folder (for example "SKILL.md").`,
    "Slash commands like /mcp__anvil__improve_resume are Claude Code features: don't suggest them.",
  ].join("\n")
}

/** Plain-language reasons for a provider's errors. */
function explain(id: ProviderId, model: string, status: number, message: string): string {
  const name = PROVIDERS[id].name
  if (status === 401 || status === 403) return `${name} didn't accept the API key. Check it in Settings, under API keys.`
  if (status === 402) return `Your ${name} account is out of credits. Add some on ${name}'s site and try again.`
  if (status === 429) return `${name} is rate-limiting this model right now. Wait a minute, or pick another model.`
  if (id === "ollama" && status === 404) {
    return `Ollama doesn't have ${model}. Pull it first with "ollama pull ${model}", or pick another model.`
  }
  if (id === "ollama" && /does not support tools/i.test(message)) {
    return `${model} can't call tools, which Anvil needs. Pick a model that can, such as llama3.1, qwen3 or mistral-nemo.`
  }
  return `${name} couldn't run ${model}${message ? `: ${message}` : ` (error ${status})`}.`
}

function formatCost(cost: number): string {
  return cost < 0.01 ? "under $0.01" : `$${cost.toFixed(2)}`
}

type CompletionBody = {
  error?: { message?: string; code?: number | string } | string
  choices?: { message: { content: string | null; tool_calls?: ToolCall[] } }[]
  usage?: { cost?: number }
}

function errorOf(body: CompletionBody | null): { code: number | null; message: string } {
  const error = body?.error
  if (!error) return { code: null, message: "" }
  if (typeof error === "string") return { code: null, message: error }
  return { code: typeof error.code === "number" ? error.code : null, message: error.message ?? "" }
}

export async function runProviderAgent(
  task: AgentTask,
  id: ProviderId,
  model: string,
  report: JobReporter,
): Promise<void> {
  const provider = PROVIDERS[id]
  const config = getProviderConfig(id)
  if (!config) {
    return report.finish("failed", `${provider.name} isn't set up. Add it in Settings, under API keys.`)
  }

  const allowed = new Set<string>([...TOOLS[task.kind], "read_guide"])
  const tools = toolsFor(task)
  const messages: Message[] = [
    { role: "system", content: systemPrompt(task) },
    { role: "user", content: promptFor(task) },
  ]
  let cost = 0
  report.step(`Asking ${model}`)

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    let res: Response
    try {
      res = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: headersFor(id, config.apiKey),
        body: JSON.stringify({
          model,
          messages,
          tools,
          tool_choice: "auto",
          // Only OpenRouter knows this; the others refuse unknown fields.
          ...(id === "openrouter" && { usage: { include: true } }),
        }),
        signal: report.signal,
      })
    } catch (error) {
      if (report.signal.aborted) return // Timed out: already reported.
      const reason = error instanceof Error ? error.message : String(error)
      return report.finish(
        "failed",
        id === "ollama"
          ? `Couldn't reach Ollama at ${config.baseUrl}. Is it running? Start it with "ollama serve".`
          : `Couldn't reach ${provider.name}: ${reason}`,
      )
    }

    const body = (await res.json().catch(() => null)) as CompletionBody | null
    const error = errorOf(body)
    if (!res.ok || body?.error || !body?.choices?.length) {
      return report.finish("failed", explain(id, model, error.code ?? res.status, error.message))
    }
    cost += body.usage?.cost ?? 0

    const reply = body.choices[0].message
    const calls = reply.tool_calls ?? []
    messages.push({ role: "assistant", content: reply.content ?? null, ...(calls.length > 0 && { tool_calls: calls }) })

    if (calls.length === 0) {
      const text = (reply.content ?? "").trim() || "Done."
      return report.finish("done", cost > 0 ? `${text}\n\n${provider.name} cost: ${formatCost(cost)}.` : text)
    }

    for (const call of calls) {
      messages.push({ role: "tool", tool_call_id: call.id, content: runCall(call) })
    }
  }
  report.finish(
    "failed",
    `${model} kept going for ${MAX_TURNS} rounds without finishing, so Anvil stopped it. Try again, or pick another model.`,
  )

  function runCall(call: ToolCall): string {
    const name = call.function.name
    let result: ToolResult
    if (!allowed.has(name)) {
      result = { text: `The tool ${name} isn't available for this task.`, error: true }
    } else {
      report.step(stepLabel(name))
      let input: unknown
      try {
        input = call.function.arguments ? JSON.parse(call.function.arguments) : {}
      } catch {
        input = undefined
      }
      if (input === undefined) result = { text: "The arguments weren't valid JSON. Try again.", error: true }
      else if (name === "read_guide") result = readGuide(skillFor(task), (input as { path?: string }).path)
      else result = callAnvilTool(name as AnvilToolName, input)
    }
    return result.error ? `Error: ${result.text}` : result.text
  }
}

// ---------- one-off questions ----------

/**
 * One question, one answer, no tools: for small jobs like reading a job
 * posting. Returns the model's text; throws an Error worded for the user.
 */
export async function askProvider(
  id: ProviderId,
  model: string,
  messages: { system: string; user: string },
  signal: AbortSignal,
): Promise<string> {
  const provider = PROVIDERS[id]
  const config = getProviderConfig(id)
  if (!config) throw new Error(`${provider.name} isn't set up. Add it in Settings, under API keys.`)
  let res: Response
  try {
    res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: headersFor(id, config.apiKey),
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: messages.system },
          { role: "user", content: messages.user },
        ],
      }),
      signal,
    })
  } catch {
    if (signal.aborted) throw new Error(`${model} took too long to answer. Try again.`)
    throw new Error(
      id === "ollama"
        ? `Couldn't reach Ollama at ${config.baseUrl}. Is it running? Start it with "ollama serve".`
        : `Couldn't reach ${provider.name}.`,
    )
  }
  const body = (await res.json().catch(() => null)) as CompletionBody | null
  const error = errorOf(body)
  if (!res.ok || body?.error || !body?.choices?.length) {
    throw new Error(explain(id, model, error.code ?? res.status, error.message))
  }
  return body.choices[0].message.content ?? ""
}
