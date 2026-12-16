import { useRef, useState } from "react"

/** The smallest the user can make the window, in pixels. */
const MIN = { width: 288, height: 240 }
/** How far an arrow key resizes it. */
const KEY_STEP = 24

type Size = { width: number; height: number }
/** Which way a handle resizes: its width, its height or both. */
export type ResizeAxis = "x" | "y" | "both"

/**
 * Lets the user resize a popup laid out by a Base UI positioner, by dragging handles on its edges
 * away from its anchor (or with the arrow keys while a handle has focus; double-click puts it
 * back to its own size). The popup's edge against the anchor stays put, so on side "bottom" the
 * handles are its bottom edge, its end edge and the corner between, and on side "top" its top
 * edge, end edge and that corner: read `data-side` to place them. Lined up on its end edge
 * (`data-align` "end"), the start edge is the free one, so the side handles go there. The size goes in inline `width`
 * and `height`, never past the room the positioner leaves on its side (`--available-height`) or
 * the window, so the positioner never flips it while it grows.
 */
export function useResizable(popupRef: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<Size | null>(null)
  const drag = useRef<{ pointer: number; x: number; y: number; from: Size; axis: ResizeAxis } | null>(null)

  /** How a pointer or key moving by (dx, dy) changes the size, given which way the popup grows. */
  const resized = (from: Size, axis: ResizeAxis, dx: number, dy: number): Size => {
    const popup = popupRef.current
    const up = popup?.dataset.side === "top"
    const rtl = popup ? getComputedStyle(popup).direction === "rtl" : false
    // Lined up on its end edge (align "end"), it grows toward its start: the handles are on that side.
    const towardStart = rtl !== (popup?.dataset.align === "end")
    return {
      width: axis === "y" ? from.width : Math.max(MIN.width, from.width + (towardStart ? -dx : dx)),
      height: axis === "x" ? from.height : Math.max(MIN.height, from.height + (up ? -dy : dy)),
    }
  }

  const current = (): Size | null => {
    const popup = popupRef.current
    // offsetWidth, not the bounding box: the open animation scales it.
    return popup ? { width: popup.offsetWidth, height: popup.offsetHeight } : null
  }

  const handleProps = (axis: ResizeAxis) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const from = current()
      if (e.button !== 0 || !from) return
      e.preventDefault()
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, from, axis }
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d || d.pointer !== e.pointerId) return
      setSize(resized(d.from, d.axis, e.clientX - d.x, e.clientY - d.y))
    },
    onPointerUp: () => {
      drag.current = null
    },
    onPointerCancel: () => {
      drag.current = null
    },
    onDoubleClick: () => setSize(null),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      const from = current()
      if (!step || !from) return
      e.preventDefault()
      setSize(resized(from, axis, step[0] * KEY_STEP, step[1] * KEY_STEP))
    },
  })

  const style: React.CSSProperties = size
    ? {
        width: size.width,
        height: size.height,
        maxWidth: "calc(100vw - 2rem)",
        maxHeight: "min(var(--available-height), calc(100dvh - 2rem))",
      }
    : {}

  return { style, handleProps, resized: size !== null }
}
