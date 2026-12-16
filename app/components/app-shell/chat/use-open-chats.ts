import { useCallback, useEffect, useState } from "react"

/** The Settings tab's value; chat tabs use the chat's id. */
export const SETTINGS_TAB = "settings"

export type ChatTab = typeof SETTINGS_TAB | number

type Stored = { ids: number[]; selected: ChatTab }

const KEY = "anvil:chat-tabs"
const DISMISSED_KEY = "anvil:chat-hints-dismissed"

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing or a full storage: the tabs just won't survive a reload.
  }
}

function readStored(): Stored {
  const stored = readJson<Partial<Stored>>(KEY, {})
  const ids = Array.isArray(stored.ids) ? stored.ids.filter((id) => Number.isInteger(id) && id > 0) : []
  const selected = stored.selected === SETTINGS_TAB || ids.includes(stored.selected as number) ? stored.selected! : SETTINGS_TAB
  return { ids, selected }
}

/**
 * The chat the panel would show: its selected chat tab, else the last chat
 * open as a tab, else none. Read when the corner button opens the mini chat.
 */
export function lastPanelChatId(): number | undefined {
  const { ids, selected } = readStored()
  return typeof selected === "number" ? selected : ids.at(-1)
}

/**
 * The chats open as tabs in the chat panel, and the tab selected: kept in the
 * browser so they're still there when the panel or the page opens again.
 * Closing a tab only hides it: the chat and its messages stay, and the recent
 * list on the Settings tab opens it again.
 */
export function useOpenChats() {
  const [state, setState] = useState<Stored>(readStored)

  useEffect(() => writeJson(KEY, state), [state])

  /** Opens a chat as a tab (at the end, if it isn't open yet) and selects it. */
  const openChat = useCallback((id: number) => {
    setState((now) => ({ ids: now.ids.includes(id) ? now.ids : [...now.ids, id], selected: id }))
  }, [])

  const select = useCallback((tab: ChatTab) => {
    setState((now) => (now.selected === tab ? now : { ...now, selected: tab }))
  }, [])

  /** Closes a chat's tab; when it was selected, the tab next to it is selected. */
  const closeChat = useCallback((id: number) => {
    setState((now) => {
      const at = now.ids.indexOf(id)
      if (at < 0) return now
      const ids = now.ids.filter((other) => other !== id)
      const selected = now.selected !== id ? now.selected : (ids[at] ?? ids[at - 1] ?? SETTINGS_TAB)
      return { ids, selected }
    })
  }, [])

  /** Closes the tabs of chats that no longer exist. */
  const drop = useCallback((gone: number[]) => {
    setState((now) => {
      const ids = now.ids.filter((id) => !gone.includes(id))
      if (ids.length === now.ids.length) return now
      const selected = now.selected === SETTINGS_TAB || ids.includes(now.selected) ? now.selected : (ids.at(-1) ?? SETTINGS_TAB)
      return { ids, selected }
    })
  }, [])

  return { ids: state.ids, selected: state.selected, openChat, select, closeChat, drop }
}

/** The token-saving hints the user closed, by chat, so they stay closed. */
export function useDismissedHints() {
  const [dismissed, setDismissed] = useState<string[]>(() => readJson<string[]>(DISMISSED_KEY, []))

  const dismiss = useCallback((key: string) => {
    setDismissed((now) => {
      // Keep the list from growing forever: the latest 200 are plenty.
      const next = [...now.filter((k) => k !== key), key].slice(-200)
      writeJson(DISMISSED_KEY, next)
      return next
    })
  }, [])

  return { isDismissed: (key: string) => dismissed.includes(key), dismiss }
}
