import { useEffect, useSyncExternalStore } from "react"

/**
 * The chats open in a floating window right now, each with a way to bring its window to the
 * user: the chat panel asks here whether a chat already floats, to go to it instead of opening
 * a second window.
 */
const windows = new Map<number, () => void>()
const listeners = new Set<() => void>()
let snapshot: ReadonlySet<number> = new Set()

function changed() {
  snapshot = new Set(windows.keys())
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const EMPTY: ReadonlySet<number> = new Set()

/** The ids of the chats open in a floating window. */
export function useFloatingChatIds(): ReadonlySet<number> {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => EMPTY,
  )
}

/**
 * Lists `chatId` as floating while `active` (its window is open and showing that chat), with
 * `focus` to bring the window to the user.
 */
export function useRegisterFloatingChat(chatId: number | null, active: boolean, focus: () => void) {
  useEffect(() => {
    if (!active || chatId === null) return
    const entry = () => focus()
    windows.set(chatId, entry)
    changed()
    return () => {
      // Only its own entry: another window may have listed the chat since.
      if (windows.get(chatId) === entry) windows.delete(chatId)
      changed()
    }
  }, [chatId, active, focus])
}

/** The ids of the chats open in a floating window, outside React. */
export function floatingChatIds(): ReadonlySet<number> {
  return snapshot
}

/** Brings `chatId`'s floating window to the user. False when it has none. */
export function focusFloatingChat(chatId: number): boolean {
  const focus = windows.get(chatId)
  focus?.()
  return focus !== undefined
}
