/**
 * Lets the page tell the startup screen (BootScreen) when the hero background
 * (the landing page's and onboarding's) is ready. "fallback" means the shader can't run here (no WebGPU, GPU failure, or
 * its code didn't load) and the static gradient stays instead.
 */
export type BackgroundState = "pending" | "ready" | "fallback"

let state: BackgroundState = "pending"
const listeners = new Set<(state: BackgroundState) => void>()

export function reportBackground(next: "ready" | "fallback") {
  if (state !== "pending") return
  state = next
  for (const listener of listeners) listener(next)
}

/** Calls back once the background has settled (right away if it already has). */
export function onBackgroundSettled(callback: (state: "ready" | "fallback") => void): () => void {
  if (state !== "pending") {
    callback(state)
    return () => {}
  }
  const listener = (s: BackgroundState) => s !== "pending" && callback(s)
  listeners.add(listener)
  return () => listeners.delete(listener)
}
