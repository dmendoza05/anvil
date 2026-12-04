import { useState } from "react"
import { Link, useRevalidator, useRouteLoaderData } from "react-router"
import {
  IconAdjustments,
  IconDeviceLaptop,
  IconExternalLink,
  IconLoader2,
  IconRefresh,
  IconSettings,
} from "@tabler/icons-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "~/components/ui/sidebar"
import { Switch } from "~/components/ui/switch"
import { setAgentEnabled, type AgentName } from "~/lib/agent-settings"
import type { loader as rootLoader } from "~/root"

const NAMES: Record<AgentName, string> = { claude: "Claude Code", openrouter: "OpenRouter" }

/** The Settings menu at the bottom of the sidebar: where Anvil runs, the AI agents, and a link to the Settings page. */
export function SidebarSettings() {
  const { isMobile } = useSidebar()
  const setup = useRouteLoaderData<typeof rootLoader>("root")?.agentSetup
  const { revalidate } = useRevalidator()
  const [open, setOpen] = useState(false)
  const [settingUp, setSettingUp] = useState<AgentName | null>(null)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={<SidebarMenuButton className="data-popup-open:bg-muted" tooltip="Settings" />}>
            <IconSettings />
            <span>Settings</span>
          </PopoverTrigger>
          <PopoverContent side={isMobile ? "top" : "right"} align="end" sideOffset={8} className="flex flex-col gap-3">
            {setup?.local && (
              <>
                <p className="flex items-center gap-2 font-medium">
                  <IconDeviceLaptop className="size-4 text-muted-foreground" aria-hidden />
                  Running Locally
                </p>
                <hr className="-mx-3 border-border" />
              </>
            )}
            {(["claude", "openrouter"] as const).map((agent) => {
              const state = setup?.[agent] ?? { ready: false, enabled: true }
              return (
                <div key={agent} className="flex min-h-7 items-center justify-between gap-3">
                  <span className="font-medium" id={`settings-${agent}`}>
                    {NAMES[agent]}
                  </span>
                  {state.ready ? (
                    <Switch
                      aria-labelledby={`settings-${agent}`}
                      checked={state.enabled}
                      onCheckedChange={(checked) => {
                        setAgentEnabled(agent, checked)
                        revalidate()
                      }}
                    />
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setOpen(false)
                        setSettingUp(agent)
                      }}
                    >
                      Setup Required
                    </Button>
                  )}
                </div>
              )
            })}
            <hr className="-mx-3 border-border" />
            <Button
              variant="ghost"
              size="sm"
              className="justify-start"
              nativeButton={false}
              render={<Link to="/settings" onClick={() => setOpen(false)} />}
            >
              <IconAdjustments />
              All settings
            </Button>
          </PopoverContent>
        </Popover>
        <SetupDialog agent={settingUp} local={setup?.local ?? false} onClose={() => setSettingUp(null)} />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/** How to set an agent up: its website, and a button that checks again without restarting Anvil. */
function SetupDialog({ agent, local, onClose }: { agent: AgentName | null; local: boolean; onClose: () => void }) {
  const { revalidate } = useRevalidator()
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  // Keep the last agent's text while the dialog animates closed.
  const [shown, setShown] = useState<AgentName>("claude")
  if (agent && agent !== shown) setShown(agent)

  const check = async () => {
    setChecking(true)
    setResult(null)
    try {
      // refresh=1 looks for Claude Code again; the OpenRouter key is re-read from .env on every check.
      const res = await fetch("/api/claude/status?refresh=1", { headers: { Accept: "application/json" } })
      if (!res.ok) throw new Error(String(res.status))
      const status: { installed: boolean | null; openrouter: boolean } = await res.json()
      const ready = shown === "claude" ? status.installed === true : status.openrouter
      if (ready) {
        revalidate()
        onClose()
      } else {
        setResult(shown === "claude" ? "Claude Code still isn't found on this computer." : "No OpenRouter API key found yet.")
      }
    } catch {
      setResult("Couldn't reach Anvil's server. Is it still running?")
    } finally {
      setChecking(false)
    }
  }

  return (
    <AlertDialog
      open={agent !== null}
      onOpenChange={(next) => {
        if (!next) {
          setResult(null)
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Set up {NAMES[shown]}</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>
            {!local ? (
              <p>
                AI agents only run when Anvil is open on the computer it runs on (localhost). Open Anvil there to set
                up {NAMES[shown]}.
              </p>
            ) : shown === "claude" ? (
              <div className="flex flex-col gap-2">
                <p>
                  Install Claude Code on this computer, then run <code className="font-mono">claude</code> once in a
                  terminal to sign in. It uses your Claude account.
                </p>
                <p>When that's done, check again. You don't need to restart Anvil.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p>
                  Create an API key on OpenRouter, then paste it on the{" "}
                  <Link to="/settings" onClick={onClose} className="underline underline-offset-4">
                    Settings page
                  </Link>
                  . OpenRouter charges your account for each run.
                </p>
                <p>You don't need to restart Anvil.</p>
              </div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {result && (
          <p role="status" className="text-sm text-destructive">
            {result}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Close</AlertDialogCancel>
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <a
                href={shown === "claude" ? "https://claude.com/claude-code" : "https://openrouter.ai/keys"}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <IconExternalLink />
            {shown === "claude" ? "Go to Claude Code" : "Go to OpenRouter"}
          </Button>
          {local && (
            <Button type="button" disabled={checking} onClick={check}>
              {checking ? <IconLoader2 className="animate-spin" /> : <IconRefresh />}
              Check again
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
