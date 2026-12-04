/**
 * The AI services Anvil can run tasks with besides Claude Code. Each speaks the
 * OpenAI chat-completions API with tool calling, so one agent loop
 * (providers.server.ts) drives them all; they differ only in where they live,
 * which key they need and which model to start with.
 *
 * Safe to import in the browser: names and settings only, never a key.
 */

export const PROVIDER_IDS = ["openrouter", "openai", "anthropic", "gemini", "xai", "deepseek", "mistral", "ollama"] as const

export type ProviderId = (typeof PROVIDER_IDS)[number]

export type Provider = {
  id: ProviderId
  name: string
  /** One line for Settings: what it is. */
  description: string
  /** The OpenAI-compatible API root, without a trailing slash. */
  baseUrl: string
  /** The environment variable holding the API key, or null for a provider that needs none (Ollama). */
  keyEnv: string | null
  /** The environment variable holding the default model. */
  modelEnv: string
  /** The environment variable holding a different API root, for a provider you host yourself (Ollama). */
  urlEnv?: string
  /** The model used when none is set. Empty for Ollama: it has whatever you pulled. */
  fallbackModel: string
  /** Where to get a key, or the download page for Ollama. */
  keyUrl: string
  /** Example for the key field. */
  keyPlaceholder: string
  /** Who pays for a run. */
  billing: string
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    description: "One key for hundreds of models from every major lab.",
    baseUrl: "https://openrouter.ai/api/v1",
    keyEnv: "OPENROUTER_API_KEY",
    modelEnv: "OPENROUTER_MODEL",
    fallbackModel: "anthropic/claude-sonnet-5.5",
    keyUrl: "https://openrouter.ai/keys",
    keyPlaceholder: "sk-or-v1-…",
    billing: "Charged to your OpenRouter account per run",
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    description: "GPT models, with an OpenAI API key.",
    baseUrl: "https://api.openai.com/v1",
    keyEnv: "OPENAI_API_KEY",
    modelEnv: "OPENAI_MODEL",
    fallbackModel: "gpt-5",
    keyUrl: "https://platform.openai.com/api-keys",
    keyPlaceholder: "sk-…",
    billing: "Charged to your OpenAI API account per run",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic API",
    description: "Claude models with an API key, for anyone not using Claude Code.",
    baseUrl: "https://api.anthropic.com/v1",
    keyEnv: "ANTHROPIC_API_KEY",
    modelEnv: "ANTHROPIC_MODEL",
    fallbackModel: "claude-sonnet-5-5",
    keyUrl: "https://console.anthropic.com/settings/keys",
    keyPlaceholder: "sk-ant-…",
    billing: "Charged to your Anthropic API account per run",
  },
  gemini: {
    id: "gemini",
    name: "Google Gemini",
    description: "Gemini models, with a Google AI Studio key.",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    keyEnv: "GEMINI_API_KEY",
    modelEnv: "GEMINI_MODEL",
    fallbackModel: "gemini-flash-latest",
    keyUrl: "https://aistudio.google.com/apikey",
    keyPlaceholder: "AIza…",
    billing: "Charged to your Google AI account per run (free tier available)",
  },
  xai: {
    id: "xai",
    name: "xAI Grok",
    description: "Grok models, with an xAI API key.",
    baseUrl: "https://api.x.ai/v1",
    keyEnv: "XAI_API_KEY",
    modelEnv: "XAI_MODEL",
    fallbackModel: "grok-4",
    keyUrl: "https://console.x.ai",
    keyPlaceholder: "xai-…",
    billing: "Charged to your xAI account per run",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    description: "DeepSeek models, with a DeepSeek API key.",
    baseUrl: "https://api.deepseek.com/v1",
    keyEnv: "DEEPSEEK_API_KEY",
    modelEnv: "DEEPSEEK_MODEL",
    fallbackModel: "deepseek-chat",
    keyUrl: "https://platform.deepseek.com/api_keys",
    keyPlaceholder: "sk-…",
    billing: "Charged to your DeepSeek account per run",
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    description: "Mistral models, with a Mistral API key.",
    baseUrl: "https://api.mistral.ai/v1",
    keyEnv: "MISTRAL_API_KEY",
    modelEnv: "MISTRAL_MODEL",
    fallbackModel: "mistral-large-latest",
    keyUrl: "https://console.mistral.ai/api-keys",
    keyPlaceholder: "…",
    billing: "Charged to your Mistral account per run",
  },
  ollama: {
    id: "ollama",
    name: "Ollama",
    description: "Models running on your own computer. Free, private, no key: pick a model that supports tools.",
    baseUrl: "http://localhost:11434/v1",
    keyEnv: null,
    modelEnv: "OLLAMA_MODEL",
    urlEnv: "OLLAMA_BASE_URL",
    fallbackModel: "",
    keyUrl: "https://ollama.com/download",
    keyPlaceholder: "",
    billing: "Free: runs on your own hardware",
  },
}

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === "string" && (PROVIDER_IDS as readonly string[]).includes(value)
}

/**
 * Model ids differ by provider: "vendor/model" (OpenRouter), "gpt-5",
 * "llama3.2:3b" or "hf.co/user/model:Q4_K_M" (Ollama). One line of safe characters.
 */
export function isModelId(value: string): boolean {
  return value.length > 0 && value.length <= 160 && /^~?[a-z0-9][\w.:/@+-]*$/i.test(value)
}
