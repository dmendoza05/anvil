/**
 * The languages Anvil's interface comes in. The choice is stored with the data
 * (app-settings.server.ts), so AI agents write in it too.
 *
 * Relative imports only: the database layer, which the MCP server loads outside
 * Vite, reads it.
 */
export const LANGUAGES = ["en", "es", "fr", "zh", "ja"] as const

export type Language = (typeof LANGUAGES)[number]

export const DEFAULT_LANGUAGE: Language = "en"

export const LANGUAGE_INFO: Record<Language, { native: string; english: string; tag: string }> = {
  en: { native: "English", english: "English", tag: "en" },
  es: { native: "Español", english: "Spanish", tag: "es" },
  fr: { native: "Français", english: "French", tag: "fr" },
  zh: { native: "简体中文", english: "Chinese (Simplified)", tag: "zh-CN" },
  ja: { native: "日本語", english: "Japanese", tag: "ja" },
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value)
}
