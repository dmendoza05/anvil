/**
 * Preferences Anvil keeps in this browser's localStorage. Every read and write
 * tolerates storage being unavailable (some private modes, blocked storage):
 * Anvil then simply uses the defaults.
 */
import type { Theme } from "~/lib/theme"

export const PREF_KEYS = {
  /** Mirrors the theme cookie, so the choice survives clearing cookies. */
  theme: "anvil:theme",
  /** "Don't show this again" on the dialog before a Claude run. */
  skipClaudeConfirm: (task: string) => `anvil:skip-claude-confirm:${task}`,
} as const

export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writePref(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage unavailable: the preference lasts for this page only.
  }
}

export type Preferences = {
  /** False when localStorage can't be used at all. */
  available: boolean
  theme: Theme | null
  /** Claude tasks whose confirmation dialog was turned off. */
  skipClaudeConfirm: string[]
}

export function loadPreferences(): Preferences {
  try {
    const keys = Object.keys(localStorage)
    const theme = localStorage.getItem(PREF_KEYS.theme)
    const prefix = PREF_KEYS.skipClaudeConfirm("")
    return {
      available: true,
      theme: theme === "light" || theme === "dark" || theme === "system" ? theme : null,
      skipClaudeConfirm: keys
        .filter((k) => k.startsWith(prefix) && localStorage.getItem(k) === "1")
        .map((k) => k.slice(prefix.length)),
    }
  } catch {
    return { available: false, theme: null, skipClaudeConfirm: [] }
  }
}
