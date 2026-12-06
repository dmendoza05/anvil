import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Whether a scrolling box has content hidden above (`top`) or below
 * (`bottom`) it, for showing a divider only where there's more to scroll to.
 * Put `ref` on the scrolling element. It updates on scroll, and when the box
 * or anything in it changes size (rows added, text wrapping, the window).
 */
export function useScrollEdges<T extends HTMLElement>() {
  const [edges, setEdges] = useState({ top: false, bottom: false })
  const element = useRef<T | null>(null)
  const cleanup = useRef<(() => void) | null>(null)

  const measure = useCallback(() => {
    const el = element.current
    if (!el) return
    // A pixel of slack: zoom and fractional sizes leave scrollTop just short of the end.
    const top = el.scrollTop > 1
    const bottom = el.scrollHeight - el.clientHeight - el.scrollTop > 1
    setEdges((now) => (now.top === top && now.bottom === bottom ? now : { top, bottom }))
  }, [])

  // A callback ref, so it starts watching whenever the element mounts (the dialog's content does on open).
  const ref = useCallback(
    (el: T | null) => {
      cleanup.current?.()
      cleanup.current = null
      element.current = el
      if (!el) return
      const resize = new ResizeObserver(measure)
      const watch = () => {
        resize.disconnect()
        resize.observe(el)
        for (const child of el.children) resize.observe(child)
      }
      // Children come and go (the "Added" note, the error), so watch the new ones too.
      const mutations = new MutationObserver(() => {
        watch()
        measure()
      })
      watch()
      mutations.observe(el, { childList: true })
      el.addEventListener("scroll", measure, { passive: true })
      measure()
      cleanup.current = () => {
        resize.disconnect()
        mutations.disconnect()
        el.removeEventListener("scroll", measure)
      }
    },
    [measure],
  )

  useEffect(() => () => cleanup.current?.(), [])

  return { ref, ...edges }
}
