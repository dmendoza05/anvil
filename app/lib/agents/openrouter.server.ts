/**
 * Runs a task with a model from OpenRouter (openrouter.ai), for anyone without
 * Claude Code. Anvil plays the agent itself: it sends the task's prompt and the
 * same Anvil tools Claude Code gets (TOOLS), runs the tools the model calls, and
 * repeats until the model answers without one.
 *
 * Needs OPENROUTER_API_KEY, from the environment or a .env file in the Anvil
 * folder (re-read on every check, so adding it needs no restart). The Settings
 * page writes it there. The key stays on the server: the browser only ever
 * learns that one is set.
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
import { readEnvFile } from "~/lib/env-file.server"
import type { AgentTask, JobReporter } from "./jobs.server"
import { promptFor, stepLabel, TOOLS } from "./jobs.server"

const API = "https://openrouter.ai/api/v1"
export const FALLBACK_MODEL = "anthropic/claude-sonnet-5.5"
/** The most model turns in one run: plenty for read, draft, check, save. */
const MAX_TURNS = 40

/** OpenRouter model ids look like "vendor/model", "vendor/model:variant" or an alias like "~vendor/model-latest". */
export function isModelId(value: string): boolean {
  return value.length <= 120 && /^~?[a-z0-9][\w.-]*\/[\w.:-]+$/i.test(value)
}

/** The API key and default model, or null when no key is set. */
export function getOpenRouterConfig(): { apiKey: string; defaultModel: string } | null {
  const file = readEnvFile()
  const apiKey = (process.env.OPENROUTER_API_KEY || file.OPENROUTER_API_KEY || "").trim()
  if (!apiKey) return null
  const model = (process.env.OPENROUTER_MODEL || file.OPENROUTER_MODEL || "").trim()
  return { apiKey, defaultModel: isModelId(model) ? model : FALLBACK_MODEL }
}

/**
 * Where each setting comes from, for the Settings page: an environment variable
 * (which wins, and Settings can't change), the .env file, or nowhere. Never the key.
 */
export function getOpenRouterSources(): {
  key: "env" | "file" | null
  model: { source: "env" | "file" | null; value: string | null }
} {
  const file = readEnvFile()
  const key = process.env.OPENROUTER_API_KEY?.trim() ? "env" : file.OPENROUTER_API_KEY?.trim() ? "file" : null
  const envModel = process.env.OPENROUTER_MODEL?.trim()
  const fileModel = file.OPENROUTER_MODEL?.trim()
  const model = envModel
    ? { source: "env" as const, value: envModel }
    : fileModel
      ? { source: "file" as const, value: fileModel }
      : { source: null, value: null }
  return { key, model }
}

export type OpenRouterKeyInfo = {
  /** Credits used, in US dollars. */
  usage: number | null
  /** The key's spending limit in US dollars, or null for none. */
  limit: number | null
  freeTier: boolean
}

/**
 * Asks OpenRouter about a key: its usage and limit, or why it was refused.
 * "unreachable" means the check couldn't be made, not that the key is wrong.
 */
export async function checkOpenRouterKey(
  apiKey: string,
): Promise<{ ok: true; info: OpenRouterKeyInfo } | { ok: false; reason: "invalid" | "unreachable"; message: string }> {
  let res: Response
  try {
    res = await fetch(`${API}/key`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    return { ok: false, reason: "unreachable", message: "Couldn't reach OpenRouter to check the key." }
  }
  if (res.status === 401 || res.status === 403) {
    return { ok: false, reason: "invalid", message: "OpenRouter didn't accept this API key." }
  }
  if (!res.ok) {
    return { ok: false, reason: "unreachable", message: `OpenRouter answered ${res.status} when checking the key.` }
  }
  const body = (await res.json().catch(() => null)) as {
    data?: { usage?: unknown; limit?: unknown; is_free_tier?: unknown }
  } | null
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)
  return {
    ok: true,
    info: { usage: num(body?.data?.usage), limit: num(body?.data?.limit), freeTier: body?.data?.is_free_tier === true },
  }
}

// ---------- models ----------

export type OpenRouterModel = { id: string; name: string; promptPerMillion: number | null }

let models: { at: number; list: OpenRouterModel[] } | undefined

/** The models that can call tools (Anvil's agent needs them), cached for an hour. */
export async function listOpenRouterModels(): Promise<OpenRouterModel[]> {
  if (models && Date.now() - models.at < 60 * 60 * 1000) return models.list
  const res = await fetch(`${API}/models`, { signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`OpenRouter answered ${res.status}`)
  const body = (await res.json()) as {
    data: { id: string; name?: string; pricing?: { prompt?: string }; supported_parameters?: string[] }[]
  }
  const list = body.data
    .filter((m) => m.supported_parameters?.includes("tools") && !m.id.endsWith(":batch"))
    .map((m) => {
      const price = Number(m.pricing?.prompt)
      return { id: m.id, name: m.name ?? m.id, promptPerMillion: Number.isFinite(price) ? price * 1_000_000 : null }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
  models = { at: Date.now(), list }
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
function readGuide(file: string | undefined): ToolResult {
  const root = path.join(process.cwd(), SKILL)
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
        "Read the resume-builder skill, the resume-writing guide Anvil follows. Call it without a path to list its files, then read SKILL.md and the references it points to.",
      parameters: schemaOf({ path: z.string().optional().describe('A path inside the skill folder, e.g. "SKILL.md"') }),
    },
  }
  return [...anvil, guide]
}

function systemPrompt(): string {
  return [
    anvilInstructions(SKILL),
    "",
    `Where the instructions say to read files in ${SKILL}, use the read_guide tool with a path relative to that folder (for example "SKILL.md").`,
    "Slash commands like /mcp__anvil__improve_resume are Claude Code features: don't suggest them.",
  ].join("\n")
}

/** Plain-language reasons for OpenRouter's errors. */
function explain(status: number, message: string): string {
  if (status === 401) return "OpenRouter didn't accept the API key. Check it in Settings, under AI agents."
  if (status === 402)
    return "Your OpenRouter account is out of credits. Add some at openrouter.ai/settings/credits and try again."
  if (status === 429) return "OpenRouter is rate-limiting this model right now. Wait a minute, or pick another model."
  return `OpenRouter couldn't run the model${message ? `: ${message}` : ` (error ${status})`}.`
}

function formatCost(cost: number): string {
  return cost < 0.01 ? "under $0.01" : `$${cost.toFixed(2)}`
}

type CompletionBody = {
  error?: { message?: string; code?: number }
  choices?: { message: { content: string | null; tool_calls?: ToolCall[] } }[]
  usage?: { cost?: number }
}

export async function runOpenRouter(task: AgentTask, model: string, report: JobReporter): Promise<void> {
  const config = getOpenRouterConfig()
  if (!config) {
    return report.finish("failed", "No OpenRouter API key is set. Add one in Settings, under AI agents.")
  }

  const allowed = new Set<string>([...TOOLS[task.kind], "read_guide"])
  const tools = toolsFor(task)
  const messages: Message[] = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: promptFor(task) },
  ]
  let cost = 0
  report.step(`Asking ${model}`)

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    let res: Response
    try {
      res = await fetch(`${API}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", "X-Title": "Anvil" },
        body: JSON.stringify({ model, messages, tools, tool_choice: "auto", usage: { include: true } }),
        signal: report.signal,
      })
    } catch (error) {
      if (report.signal.aborted) return // Timed out: already reported.
      return report.finish("failed", `Couldn't reach OpenRouter: ${error instanceof Error ? error.message : String(error)}`)
    }

    const body = (await res.json().catch(() => null)) as CompletionBody | null
    if (!res.ok || body?.error || !body?.choices?.length) {
      return report.finish("failed", explain(body?.error?.code ?? res.status, body?.error?.message ?? ""))
    }
    cost += body.usage?.cost ?? 0

    const reply = body.choices[0].message
    const calls = reply.tool_calls ?? []
    messages.push({ role: "assistant", content: reply.content ?? null, ...(calls.length > 0 && { tool_calls: calls }) })

    if (calls.length === 0) {
      const text = (reply.content ?? "").trim() || "Done."
      return report.finish("done", cost > 0 ? `${text}\n\nOpenRouter cost: ${formatCost(cost)}.` : text)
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
      else if (name === "read_guide") result = readGuide((input as { path?: string }).path)
      else result = callAnvilTool(name as AnvilToolName, input)
    }
    return result.error ? `Error: ${result.text}` : result.text
  }
}
