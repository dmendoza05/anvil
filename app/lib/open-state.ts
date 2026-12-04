import { useCallback, useState } from "react"
import { useRouteLoaderData } from "react-router"

import type { loader as rootLoader } from "~/root"

/*
 * Which collapsible parts of the app are open, remembered across visits in the
 * "open_state" cookie, so the server renders them as they were left (no flash
 * of the default). The cookie holds only parts someone has toggled, as
 * "+id" (open) or "-id" (closed), most recent last.
 */

const COOKIE = "open_state"
const MAX_AGE = 60 * 60 * 24 * 365
/** Keep the cookie well under the browser's 4 KB limit by dropping the oldest entries. */
const MAX_LENGTH = 3000

export type OpenState = Record<string, boolean>

export function openStateFromCookie(header: string | null | undefined): OpenState {
  const raw = header?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]*)`))?.[1]
  if (!raw) return {}
  let value: string
  try {
    value = decodeURIComponent(raw)
  } catch {
    return {}
  }
  const state: OpenState = {}
  for (const entry of value.split("\n")) {
    if (entry.length > 1 && (entry[0] === "+" || entry[0] === "-")) state[entry.slice(1)] = entry[0] === "+"
  }
  return state
}

function saveOpenState(id: string, open: boolean) {
  const state = openStateFromCookie(document.cookie)
  delete state[id] // re-added last, as the most recent
  state[id] = open
  const entries = Object.entries(state).map(([key, isOpen]) => `${isOpen ? "+" : "-"}${key}`)
  let value = encodeURIComponent(entries.join("\n"))
  while (value.length > MAX_LENGTH && entries.length > 1) {
    entries.shift()
    value = encodeURIComponent(entries.join("\n"))
  }
  document.cookie = `${COOKIE}=${value}; path=/; max-age=${MAX_AGE}; samesite=lax`
}

/**
 * Open/closed state for a collapsible part, remembered under `id` (unique
 * across the app, e.g. "resume:experience"). Starts at `defaultOpen` until
 * someone toggles it.
 */
export function usePersistentOpen(id: string, defaultOpen = true): [boolean, (open: boolean) => void] {
  // The root loader only runs on a full page load (and after actions); after that the cookie,
  // written on every toggle, is the current value. Both agree while hydrating.
  const serverState = useRouteLoaderData<typeof rootLoader>("root")?.openState ?? {}
  const [open, setOpenState] = useState(() => {
    const saved = (typeof document === "undefined" ? serverState : openStateFromCookie(document.cookie))[id]
    return saved ?? defaultOpen
  })
  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next)
      saveOpenState(id, next)
    },
    [id],
  )
  return [open, setOpen]
}
