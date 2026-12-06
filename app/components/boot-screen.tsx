import { useEffect, useRef, useState } from "react"
import { useLocation, useRevalidator, useRouteLoaderData } from "react-router"
import {
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconInfoCircle,
  IconLoader2,
  IconRefresh,
} from "@tabler/icons-react"

import { AppLogo } from "~/components/app-logo"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Label } from "~/components/ui/label"
import { PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import { onBackgroundSettled } from "~/lib/boot-signals"
import { loadPreferences, PREF_KEYS, writePref } from "~/lib/preferences"
import { applyTheme, hasThemeCookie } from "~/lib/theme"
import type { loader as rootLoader } from "~/root"
import type { ClaudeStatus } from "~/routes/api/claude/status/route"

/**
 * The startup screen, shown on the first page load of a browser session while
 * Anvil gets ready:
 *
 * 1. the background of the landing page and onboarding (the WebGPU shader, or its gradient fallback),
 * 2. preferences saved in this browser (localStorage),
 * 3. whether Claude Code can run here (GET /api/claude/status). If it isn't
 *    installed, the screen waits on how to install it, until the user checks
 *    again or skips (for good, with "Don't show this again").
 *
 * The server renders it, so nothing shows before it. Later loads in the same
 * session hide it before the first paint (BOOTED_KEY, set by bootScript).
 */

export const BOOTED_KEY = "anvil:booted"

/** Runs in <head> before the page paints: skips the startup screen once per session. */
export const bootScript = `try{if(sessionStorage.getItem(${JSON.stringify(BOOTED_KEY)}))document.documentElement.dataset.booted=""}catch(e){}`

const MIN_VISIBLE_MS = 900
/** The longest any step may take on its own (see the failsafe in app.css). */
const STEP_TIMEOUT_MS = 8000
const FADE_MS = 400

const INSTALL = {
  unix: { label: "macOS, Linux or WSL", command: "curl -fsSL https://claude.ai/install.sh | bash" },
  windows: { label: "Windows PowerShell", command: "irm https://claude.ai/install.ps1 | iex" },
} as const

type StepId = "background" | "preferences" | "claude"
/** "waiting": needs the user (the Claude Code install instructions). */
type StepState = "pending" | "waiting" | "done" | "info" | "warn"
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
  // Only the landing page and onboarding have the shader background.
  const [withBackground] = useState(pathname === "/" || pathname === "/welcome")
  const [steps, setSteps] = useState<Partial<Record<StepId, Step>>>(() => ({
    ...(withBackground && { background: { state: "pending", label: LABELS.background } }),
    preferences: { state: "pending", label: LABELS.preferences },
    claude: { state: "pending", label: LABELS.claude },
  }))
  const [phase, setPhase] = useState<"running" | "leaving" | "gone">("running")
  // The app's JavaScript is running, so the CSS failsafe can stand down.
  const [hydrated, setHydrated] = useState(false)
  /** The API providers set up, so tasks can run without Claude Code. */
  const [providers, setProviders] = useState<ProviderId[]>([])
  const startedAt = useRef(0)
  const knownCanRun = useRef(Boolean(root?.agents.claude || root?.agents.providers.length))

  const settle = (id: StepId, state: StepState, detail?: string) =>
    setSteps((s) => ({ ...s, [id]: { state, label: LABELS[id], detail } }))

  /** Asks the server about Claude Code (and the API providers), and settles step 3. */
  const checkClaude = (skipInstall: boolean, isCancelled: () => boolean = () => false) =>
    fetch("/api/claude/status?refresh=1", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(STEP_TIMEOUT_MS),
    })
      .then((res) => (res.ok ? (res.json() as Promise<ClaudeStatus>) : Promise.reject(new Error(String(res.status)))))
      .then((status) => {
        if (isCancelled()) return
        setProviders(status.providers)
        if (!status.local) settle("claude", "info", "Not on this computer, so Claude Code commands are shown instead")
        else if (status.installed)
          settle("claude", "done", status.version ? `Claude Code ${status.version} found` : "Claude Code found")
        else if (skipInstall) settle("claude", "info", notInstalledNote(status.providers))
        else settle("claude", "waiting", "Not installed")
        // The agent buttons appear or disappear with it.
        if (status.canRun !== knownCanRun.current) {
          knownCanRun.current = status.canRun
          return true
        }
      })
      .catch(() => {
        if (!isCancelled()) settle("claude", "warn", "Couldn't check, so Claude Code commands are shown instead")
      })

  useEffect(() => {
    setHydrated(true)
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
      if (prefs.agent && prefs.agent !== "claude") parts.push(`${PROVIDERS[prefs.agent].name} agent`)
      if (prefs.skipClaudeConfirm.length) parts.push("Claude confirmations off")
      settle("preferences", "done", parts.join(" · "))
    }

    // 3. Claude Code, looked up again in case it was installed since Anvil started.
    checkClaude(prefs.skipClaudeInstall, () => cancelled).then((changed) => {
      if ((needsReload || changed) && !cancelled) revalidate()
    })

    return () => {
      cancelled = true
      stopWaiting()
    }
    // Once per page load.
  }, [])

  // When every step has settled: stay up at least MIN_VISIBLE_MS, then fade out.
  const allSettled = Object.values(steps).every((step) => step.state !== "pending" && step.state !== "waiting")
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

  const installing = steps.claude?.state === "waiting"

  return (
    <div
      data-hydrated={hydrated ? "" : undefined}
      className="boot-screen fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto px-6 py-10 text-white transition-opacity ease-out"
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
      <div className={`m-auto flex w-full flex-col items-center gap-8 ${installing ? "max-w-lg" : "max-w-sm"}`}>
        <div className="flex flex-col items-center gap-3">
          <AppLogo className="size-16 drop-shadow-lg" decorative />
          <p className="text-3xl font-bold tracking-tight drop-shadow-sm">Anvil</p>
        </div>
        <div className="flex w-full flex-col gap-4 rounded-2xl bg-black/25 p-5 text-sm shadow-lg ring-1 ring-white/15 backdrop-blur-sm">
          <ul role="status" aria-live="polite" aria-busy={!allSettled} aria-label="Starting Anvil" className="flex flex-col gap-3">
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
          {installing && (
            <InstallClaude
              providers={providers}
              onCheck={() =>
                checkClaude(false).then((changed) => {
                  if (changed) revalidate()
                })
              }
              onSkip={(forGood) => {
                if (forGood) writePref(PREF_KEYS.skipClaudeInstall, "1")
                settle("claude", "info", notInstalledNote(providers))
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function notInstalledNote(providers: ProviderId[]): string {
  return providers.length > 0
    ? `Not installed, so tasks run with ${PROVIDERS[providers[0]].name}`
    : "Not installed, so Claude Code commands are shown instead"
}

/** How to install Claude Code, with "Check again" and "Skip". */
function InstallClaude({
  providers,
  onCheck,
  onSkip,
}: {
  providers: ProviderId[]
  onCheck: () => Promise<unknown>
  onSkip: (forGood: boolean) => void
}) {
  const [os, setOs] = useState<keyof typeof INSTALL>("unix")
  const [copied, setCopied] = useState(false)
  const [checking, setChecking] = useState(false)
  const [notYet, setNotYet] = useState(false)
  const [forGood, setForGood] = useState(false)

  useEffect(() => {
    if (/Windows/i.test(navigator.userAgent)) setOs("windows")
  }, [])

  const { command } = INSTALL[os]
  const other = os === "unix" ? "windows" : "unix"

  return (
    <section aria-labelledby="install-claude-title" className="flex flex-col gap-3 border-t border-white/15 pt-4">
      <h2 id="install-claude-title" className="flex items-center gap-2 font-semibold">
        <IconDownload className="size-4" aria-hidden />
        Install Claude Code
      </h2>
      <p className="text-white/80">
        Anvil can ask Claude Code to fill in your profile and tailor your resume to each job. It runs on this computer
        with your Claude account. To install it, run this in a terminal ({INSTALL[os].label}):
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-black/40 px-3 py-2 font-mono text-xs whitespace-nowrap">
          {command}
        </code>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-white hover:bg-white/15 hover:text-white"
          aria-label={copied ? "Copied" : "Copy command"}
          onClick={async () => {
            await navigator.clipboard.writeText(command)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
        >
          {copied ? <IconCheck /> : <IconCopy />}
        </Button>
      </div>
      <p className="text-xs text-white/70">
        Then run <code className="font-mono">claude</code> once to sign in.{" "}
        <button type="button" className="underline underline-offset-2 hover:text-white" onClick={() => setOs(other)}>
          Using {INSTALL[other].label}?
        </button>{" "}
        <a
          href="https://claude.com/claude-code"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-white"
        >
          More ways to install
          <IconExternalLink className="size-3" aria-hidden />
        </a>
      </p>
      <p className="text-xs text-white/70">
        {providers.length > 0 ? (
          <>
            {PROVIDERS[providers[0]].name} is set up, so you can skip this and use it instead.
          </>
        ) : (
          <>
            No Claude account? Skip this, then add OpenAI, Gemini, Grok, DeepSeek, OpenRouter or a local Ollama in
            Settings, under API keys.
          </>
        )}
      </p>
      {notYet && (
        <p role="alert" className="text-xs text-amber-200">
          Still not found. Finish the install, then check again. You may need to restart Anvil if it can't see the new
          command.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          className="bg-white text-[#144a67] hover:bg-white/90"
          disabled={checking}
          onClick={async () => {
            setChecking(true)
            setNotYet(false)
            await onCheck()
            setChecking(false)
            setNotYet(true)
          }}
        >
          {checking ? <IconLoader2 className="animate-spin" /> : <IconRefresh />}
          Check again
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-white hover:bg-white/15 hover:text-white"
          onClick={() => onSkip(forGood)}
        >
          Skip
        </Button>
        <Label className="ml-auto flex items-center gap-2 text-xs font-normal text-white/80">
          <Checkbox checked={forGood} onCheckedChange={(checked) => setForGood(checked === true)} />
          Don't show this again
        </Label>
      </div>
    </section>
  )
}

function StepIcon({ state }: { state: StepState }) {
  const cls = "mt-0.5 size-4 shrink-0"
  if (state === "pending")
    return <IconLoader2 className={`${cls} animate-spin motion-reduce:animate-none`} aria-label="In progress" />
  if (state === "done") return <IconCircleCheck className={`${cls} text-lime-300`} aria-label="Done" />
  if (state === "warn" || state === "waiting")
    return <IconAlertTriangle className={`${cls} text-amber-300`} aria-label="Needs attention" />
  return <IconInfoCircle className={`${cls} text-sky-200`} aria-label="Note" />
}
