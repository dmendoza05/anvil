import { useEffect, useRef, useState } from "react"

import { PREF_KEYS, readPref, writePref } from "~/lib/preferences"

/** The narrowest the user can make the chat panel, in pixels. */
const MIN_WIDTH = 320
/** Room always left for the page beside it, in pixels. */
const PAGE_ROOM = 48
/** How far an arrow key resizes it. */
const KEY_STEP = 32

function clamp(width: number): number {
  const max = typeof window === "undefined" ? width : window.innerWidth - PAGE_ROOM
  return Math.round(Math.max(MIN_WIDTH, Math.min(width, max)))
}

/**
 * Lets the user resize the chat side panel by dragging its inner edge (the
 * left one: the panel sits on the right of the window), or with the arrow
 * keys while the handle has focus. Double-click puts it back to its own width.
 * The width is remembered in this browser. It goes in the `--chat-width`
 * custom property, which the panel's class uses from the `sm` breakpoint up:
 * on a phone the panel is the whole screen anyway.
 */
export function usePanelWidth(panelRef: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState<number | null>(null)
  const drag = useRef<{ pointer: number; x: number; from: number } | null>(null)

  // localStorage only exists in the browser: read it after hydrating.
  useEffect(() => {
    const saved = Number(readPref(PREF_KEYS.chatPanelWidth))
    if (saved > 0) setWidth(clamp(saved))
  }, [])

  const save = (next: number | null) => {
    setWidth(next)
    writePref(PREF_KEYS.chatPanelWidth, next === null ? null : String(next))
  }

  // offsetWidth, not the bounding box: the open animation moves it.
  const current = () => width ?? panelRef.current?.offsetWidth ?? null

  const handleProps = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const from = current()
      if (e.button !== 0 || from === null) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { pointer: e.pointerId, x: e.clientX, from }
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d || d.pointer !== e.pointerId) return
      // Dragging left widens it.
      setWidth(clamp(d.from - (e.clientX - d.x)))
    },
    onPointerUp: () => {
      if (!drag.current) return
      drag.current = null
      if (width !== null) save(width)
    },
    onPointerCancel: () => {
      drag.current = null
    },
    onDoubleClick: () => save(null),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      const step = { ArrowLeft: KEY_STEP, ArrowRight: -KEY_STEP }[e.key]
      const from = current()
      if (!step || from === null) return
      e.preventDefault()
      save(clamp(from + step))
    },
  }

  const style = (width === null ? {} : { "--chat-width": `${width}px` }) as React.CSSProperties

  return { style, handleProps, width, minWidth: MIN_WIDTH }
}
