/**
 * Settings for chats with Claude in the chat panel (its Settings tab), and the
 * limits behind its token-saving hints. Shared by the web app, the chat runner
 * and the MCP server, so no imports.
 */

/** The model chats use. "default" leaves it to Claude Code. */
export const CHAT_MODELS = ["default", "sonnet", "opus", "haiku"] as const

export type ChatModel = (typeof CHAT_MODELS)[number]

export const CHAT_MODEL_LABELS: Record<ChatModel, { label: string; hint: string }> = {
  default: { label: "Default", hint: "Whatever Claude Code uses on this computer" },
  sonnet: { label: "Sonnet", hint: "Good for most things" },
  opus: { label: "Opus", hint: "Harder work, uses the most" },
  haiku: { label: "Haiku", hint: "Quick edits, uses the least" },
}

export function isChatModel(value: unknown): value is ChatModel {
  return CHAT_MODELS.includes(value as ChatModel)
}

/** Anvil tools that change something: Claude asks before using them, unless the user lets it. */
export const CHAT_WRITE_TOOLS = [
  "update_profile",
  "save_tailored_resume",
  "create_application",
  "update_application",
  "update_skill_note",
  "finish_resume_import",
] as const

export type ChatWriteTool = (typeof CHAT_WRITE_TOOLS)[number]

export const CHAT_WRITE_TOOL_LABELS: Record<ChatWriteTool, string> = {
  update_profile: "Save changes to your resume",
  save_tailored_resume: "Save tailored resumes",
  create_application: "Add applications",
  update_application: "Change applications",
  update_skill_note: "Change notes on your skills",
  finish_resume_import: "Clear uploaded resume text once it's in your profile",
}

export function isChatWriteTool(value: unknown): value is ChatWriteTool {
  return CHAT_WRITE_TOOLS.includes(value as ChatWriteTool)
}

export type ChatSettings = {
  model: ChatModel
  /** Keep answers to a few sentences. */
  shortAnswers: boolean
  /** When asked to do something, do it and say what changed in a sentence or two. */
  minimalActions: boolean
  /** Write tools Claude may use without asking, in every chat. */
  autoAllow: ChatWriteTool[]
}

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  model: "default",
  shortAnswers: false,
  minimalActions: true,
  autoAllow: [],
}

/** Messages (yours and Claude's) after which a chat suggests starting a new one. */
export const LONG_CHAT_MESSAGES = 20

/** Messages after which coming back from a break gets a hint. */
export const IDLE_HINT_MESSAGES = 10

/**
 * How long Claude keeps a chat's start cached. Coming back later, the whole
 * chat is read again at full cost.
 */
export const CACHE_IDLE_MS = 5 * 60_000
