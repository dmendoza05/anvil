import { useState } from "react"
import { Link, useRevalidator, useRouteLoaderData } from "react-router"
import {
  IconAdjustments,
  IconDeviceLaptop,
  IconExternalLink,
  IconLoader2,
  IconPlus,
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
import { PROVIDER_IDS, PROVIDERS } from "~/lib/agents/providers"
import type { loader as rootLoader } from "~/root"

const nameOf = (agent: AgentName) => (agent === "claude" ? "Claude Code" : PROVIDERS[agent].name)

/** The Settings menu at the bottom of the sidebar: where Anvil runs, the AI agents, and a link to the Settings page. */
export function SidebarSettings() {
  const { isMobile } = useSidebar()
  const setup = useRouteLoaderData<typeof rootLoader>("root")?.agentSetup
  const { revalidate } = useRevalidator()
  const [open, setOpen] = useState(false)
  const [settingUp, setSettingUp] = useState(false)
  // Claude Code always shows; a provider once it's set up. The rest are added on the Settings page.
  const agents: AgentName[] = ["claude", ...PROVIDER_IDS.filter((id) => setup?.providers[id].ready)]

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
            {agents.map((agent) => {
              const state = (agent === "claude" ? setup?.claude : setup?.providers[agent]) ?? { ready: false, enabled: true }
              return (
                <div key={agent} className="flex min-h-7 items-center justify-between gap-3">
                  <span className="font-medium" id={`sidebar-agent-${agent}`}>
                    {nameOf(agent)}
                  </span>
                  {state.ready ? (
                    <Switch
                      aria-labelledby={`sidebar-agent-${agent}`}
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
                        setSettingUp(true)
                      }}
                    >
                      Setup Required
                    </Button>
                  )}
                </div>
              )
            })}
            {setup?.local && (
              <Button
                variant="ghost"
                size="sm"
                className="justify-start"
                nativeButton={false}
                render={<Link to="/settings#settings-api-keys" onClick={() => setOpen(false)} />}
              >
                <IconPlus />
                Add an AI service
              </Button>
            )}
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
        <SetupClaudeDialog open={settingUp} local={setup?.local ?? false} onClose={() => setSettingUp(false)} />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/** How to set up Claude Code: its website, and a button that checks again without restarting Anvil. */
function SetupClaudeDialog({ open, local, onClose }: { open: boolean; local: boolean; onClose: () => void }) {
  const { revalidate } = useRevalidator()
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  const check = async () => {
    setChecking(true)
    setResult(null)
    try {
      // refresh=1 looks for Claude Code again instead of using the cached answer.
      const res = await fetch("/api/claude/status?refresh=1", { headers: { Accept: "application/json" } })
      if (!res.ok) throw new Error(String(res.status))
      const status: { installed: boolean | null } = await res.json()
      if (status.installed) {
        revalidate()
        onClose()
      } else {
        setResult("Claude Code still isn't found on this computer.")
      }
    } catch {
      setResult("Couldn't reach Anvil's server. Is it still running?")
    } finally {
      setChecking(false)
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setResult(null)
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Set up Claude Code</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>
            {!local ? (
              <p>
                AI agents only run when Anvil is open on the computer it runs on (localhost). Open Anvil there to set
                up Claude Code.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <p>
                  Install Claude Code on this computer, then run <code className="font-mono">claude</code> once in a
                  terminal to sign in. It uses your Claude account.
                </p>
                <p>
                  When that's done, check again. You don't need to restart Anvil. No Claude account? Use OpenAI, Gemini,
                  Grok, DeepSeek, Ollama or another service: add it on the{" "}
                  <Link to="/settings#settings-api-keys" onClick={onClose} className="underline underline-offset-4">
                    Settings page
                  </Link>
                  .
                </p>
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
            render={<a href="https://claude.com/claude-code" target="_blank" rel="noreferrer" />}
          >
            <IconExternalLink />
            Go to Claude Code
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
