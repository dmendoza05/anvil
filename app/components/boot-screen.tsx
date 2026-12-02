import { useEffect, useRef, useState } from "react"
import { useLocation, useRevalidator, useRouteLoaderData } from "react-router"
import { IconAlertTriangle, IconCircleCheck, IconInfoCircle, IconLoader2 } from "@tabler/icons-react"

import { AppLogo } from "~/components/app-logo"
import { onBackgroundSettled } from "~/lib/boot-signals"
import { loadPreferences } from "~/lib/preferences"
import { applyTheme, hasThemeCookie } from "~/lib/theme"
import type { loader as rootLoader } from "~/root"
import type { ClaudeStatus } from "~/routes/api.claude-status"

/**
 * The startup screen, shown on the first page load of a browser session while
 * Anvil gets ready:
 *
 * 1. the landing page's background (the WebGPU shader, or its gradient fallback),
 * 2. preferences saved in this browser (localStorage),
 * 3. whether Claude Code can run here (GET /api/claude/status).
 *
 * The server renders it, so nothing shows before it. Later loads in the same
 * session hide it before the first paint (BOOTED_KEY, set by bootScript).
 */

export const BOOTED_KEY = "anvil:booted"

/** Runs in <head> before the page paints: skips the startup screen once per session. */
export const bootScript = `try{if(sessionStorage.getItem(${JSON.stringify(BOOTED_KEY)}))document.documentElement.dataset.booted=""}catch(e){}`

const MIN_VISIBLE_MS = 900
/** The longest any step may take (see the failsafe in app.css). */
const STEP_TIMEOUT_MS = 8000
const FADE_MS = 400

type StepId = "background" | "preferences" | "claude"
type StepState = "pending" | "done" | "info" | "warn"
type Step = { state: StepState; label: string; detail?: string }

const LABELS: Record<StepId, string> = {
  background: "Loading the background",
  preferences: "Reading your preferences",
  claude: "Checking for Claude Code",
}

export function BootScreen() {
  const { pathname } = useLocation()
  const root = useRouteLoaderData<typeof rootLoader>("root")
  const { revalidate } = useRevalidator()
  // Only the landing page has the shader background.
  const [withBackground] = useState(pathname === "/")
  const [steps, setSteps] = useState<Partial<Record<StepId, Step>>>(() => ({
    ...(withBackground && { background: { state: "pending", label: LABELS.background } }),
    preferences: { state: "pending", label: LABELS.preferences },
    claude: { state: "pending", label: LABELS.claude },
  }))
  const [phase, setPhase] = useState<"running" | "leaving" | "gone">("running")
  const startedAt = useRef(0)
  const knownCanRun = useRef(root?.canRunClaude ?? false)

  const settle = (id: StepId, state: StepState, detail: string) =>
    setSteps((s) => ({ ...s, [id]: { state, label: LABELS[id], detail } }))

  useEffect(() => {
    let booted = false
    try {
      booted = sessionStorage.getItem(BOOTED_KEY) !== null
    } catch {}
    if (booted) {
      setPhase("gone")
      return
    }
    startedAt.current = performance.now()
    let cancelled = false
    let needsReload = false

    // 1. The background: wait for the shader's first frame, or its fallback.
    let stopWaiting = () => {}
    if (withBackground) {
      const timer = setTimeout(
        () => settle("background", "info", "Taking a while, so using the simple background"),
        STEP_TIMEOUT_MS,
      )
      const unsubscribe = onBackgroundSettled((state) => {
        clearTimeout(timer)
        if (state === "ready") settle("background", "done", "Ready")
        else settle("background", "info", "This browser can't run the animation, so using the simple background")
      })
      stopWaiting = () => {
        clearTimeout(timer)
        unsubscribe()
      }
    }

    // 2. Preferences in localStorage. The theme cookie may have been cleared: restore it.
    const prefs = loadPreferences()
    if (!prefs.available) {
      settle("preferences", "warn", "Browser storage is off, so using the defaults")
    } else {
      if (prefs.theme && !hasThemeCookie()) {
        applyTheme(prefs.theme)
        needsReload = true
      }
      const theme = prefs.theme ?? "system"
      const parts = [`${theme[0].toUpperCase()}${theme.slice(1)} theme`]
      if (prefs.skipClaudeConfirm.length) parts.push("Claude confirmations off")
      settle("preferences", "done", parts.join(" · "))
    }

    // 3. Claude Code, looked up again in case it was installed since Anvil started.
    fetch("/api/claude/status?refresh=1", { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(STEP_TIMEOUT_MS) })
      .then((res) => (res.ok ? (res.json() as Promise<ClaudeStatus>) : Promise.reject(new Error(String(res.status)))))
      .then((status) => {
        if (cancelled) return
        if (!status.local) settle("claude", "info", "Not on this computer, so Claude Code commands are shown instead")
        else if (status.installed)
          settle("claude", "done", status.version ? `Claude Code ${status.version} found` : "Claude Code found")
        else settle("claude", "info", "Not installed, so Claude Code commands are shown instead")
        // The buttons appear or disappear with it.
        if (status.canRun !== knownCanRun.current) needsReload = true
      })
      .catch(() => !cancelled && settle("claude", "warn", "Couldn't check, so Claude Code commands are shown instead"))
      .finally(() => {
        if (needsReload && !cancelled) revalidate()
      })

    return () => {
      cancelled = true
      stopWaiting()
    }
    // Once per page load.
  }, [])

  // When every step has settled: stay up at least MIN_VISIBLE_MS, then fade out.
  const allSettled = Object.values(steps).every((step) => step.state !== "pending")
  useEffect(() => {
    if (phase !== "running" || !allSettled) return
    const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAt.current))
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(BOOTED_KEY, "1")
      } catch {}
      setPhase("leaving")
    }, wait)
    return () => clearTimeout(t)
  }, [allSettled, phase])

  useEffect(() => {
    if (phase !== "leaving") return
    const t = setTimeout(() => {
      document.documentElement.dataset.booted = ""
      setPhase("gone")
    }, FADE_MS)
    return () => clearTimeout(t)
  }, [phase])

  if (phase === "gone") return null

  return (
    <div
      className="boot-screen fixed inset-0 z-[100] flex items-center justify-center px-6 text-white transition-opacity ease-out"
      style={{
        transitionDuration: `${FADE_MS}ms`,
        opacity: phase === "leaving" ? 0 : 1,
        background: [
          "radial-gradient(ellipse 60% 55% at 22% 30%, #b5e884cc, transparent 70%)",
          "radial-gradient(ellipse 55% 60% at 70% 62%, #5ea420bb, transparent 70%)",
          "radial-gradient(ellipse 50% 50% at 88% 12%, #113ef5aa, transparent 70%)",
          "radial-gradient(ellipse 55% 55% at 15% 88%, #215469, transparent 70%)",
          "#144a67",
        ].join(", "),
      }}
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-3">
          <AppLogo className="size-16 drop-shadow-lg" decorative />
          <p className="text-3xl font-bold tracking-tight drop-shadow-sm">Anvil</p>
        </div>
        <ul
          role="status"
          aria-live="polite"
          aria-busy={!allSettled}
          aria-label="Starting Anvil"
          className="flex w-full flex-col gap-3 rounded-2xl bg-black/25 p-5 text-sm shadow-lg ring-1 ring-white/15 backdrop-blur-sm"
        >
          {Object.entries(steps).map(([id, step]) => (
            <li key={id} className="flex gap-3">
              <StepIcon state={step.state} />
              <div className="min-w-0">
                <p className="font-medium">{step.label}</p>
                {step.detail && <p className="text-xs text-white/75">{step.detail}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function StepIcon({ state }: { state: StepState }) {
  const cls = "mt-0.5 size-4 shrink-0"
  if (state === "pending") return <IconLoader2 className={`${cls} animate-spin motion-reduce:animate-none`} aria-label="In progress" />
  if (state === "done") return <IconCircleCheck className={`${cls} text-lime-300`} aria-label="Done" />
  if (state === "warn") return <IconAlertTriangle className={`${cls} text-amber-300`} aria-label="Warning" />
  return <IconInfoCircle className={`${cls} text-sky-200`} aria-label="Note" />
}
