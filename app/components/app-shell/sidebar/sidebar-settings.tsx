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
  AlertDialogDescription,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { useCloseGuard } from "~/components/close-guard"
import { PinnedAlertDialogContent, PinnedDialogBody, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "~/components/ui/sidebar"
import { Switch } from "~/components/ui/switch"
import { setAgentEnabled, type AgentName } from "~/lib/agent-settings"
import { PROVIDER_IDS, PROVIDERS } from "~/lib/agents/providers"
import { useT } from "~/lib/i18n"
import type { loader as rootLoader } from "~/root"
import { FeedbackLink, LanguageSetting } from "./sidebar-preferences"

const nameOf = (agent: AgentName) => (agent === "claude" ? "Claude Code" : PROVIDERS[agent].name)

/**
 * The Settings menu at the bottom of the sidebar: where Anvil runs, the AI
 * agents, the interface language, feedback, and a link to the Settings page.
 * The timezone is on the Settings page.
 */
export function SidebarSettings() {
  const t = useT()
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
          <PopoverTrigger render={<SidebarMenuButton className="data-popup-open:bg-muted" tooltip={t("menu.settings")} />}>
            <IconSettings />
            <span>{t("menu.settings")}</span>
          </PopoverTrigger>
          <PopoverContent side={isMobile ? "top" : "right"} align="end" sideOffset={8} className="flex flex-col gap-3">
            {setup?.local && (
              <>
                <p className="flex items-center gap-2 font-medium">
                  <IconDeviceLaptop className="size-4 text-muted-foreground" aria-hidden />
                  {t("menu.runningLocally")}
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
                      {t("menu.setupRequired")}
                    </Button>
                  )}
                </div>
              )
            })}
            <hr className="-mx-3 border-border" />
            <LanguageSetting />
            <hr className="-mx-3 border-border" />
            <FeedbackLink onOpen={() => setOpen(false)} />
            <Button
              variant="ghost"
              size="sm"
              className="justify-start"
              nativeButton={false}
              render={<Link to="/settings" onClick={() => setOpen(false)} />}
            >
              <IconAdjustments />
              {t("menu.allSettings")}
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
  const t = useT()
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
        setResult(t("claudeSetup.notFound"))
      }
    } catch {
      setResult(t("claudeSetup.unreachable"))
    } finally {
      setChecking(false)
    }
  }

  // Closing while the check runs asks first; there's nothing typed to lose.
  const guard = useCloseGuard({
    open,
    busy: checking,
    trackInput: false,
    onOpenChange: (next: boolean) => {
      if (!next) {
        setResult(null)
        onClose()
      }
    },
  })

  return (
    <AlertDialog open={open} onOpenChange={guard.onOpenChange}>
      <PinnedAlertDialogContent>
        <PinnedDialogHeader>
          <AlertDialogTitle>{t("claudeSetup.title")}</AlertDialogTitle>
        </PinnedDialogHeader>
        {/* The setup steps are long, so they scroll here rather than sitting in the pinned header. */}
        <PinnedDialogBody>
          <AlertDialogDescription render={<div />}>
            {!local ? (
              <p>{t("claudeSetup.notLocal")}</p>
            ) : (
              <div className="flex flex-col gap-2">
                <p>{t.rich("claudeSetup.install", { code: (text) => <code className="font-mono">{text}</code> })}</p>
                <p>
                  {t.rich("claudeSetup.then", {
                    link: (text) => (
                      <Link to="/settings#settings-api-keys" onClick={onClose} className="underline underline-offset-4">
                        {text}
                      </Link>
                    ),
                  })}
                </p>
              </div>
            )}
          </AlertDialogDescription>
          {result && (
            <p role="status" className="text-sm text-destructive">
              {result}
            </p>
          )}
        </PinnedDialogBody>
        <PinnedDialogFooter>
          <AlertDialogCancel>{t("common.close")}</AlertDialogCancel>
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href="https://claude.com/claude-code" target="_blank" rel="noreferrer" />}
          >
            <IconExternalLink />
            {t("claudeSetup.goTo")}
          </Button>
          {local && (
            <Button type="button" disabled={checking} onClick={check}>
              {checking ? <IconLoader2 className="animate-spin" /> : <IconRefresh />}
              {t("common.checkAgain")}
            </Button>
          )}
        </PinnedDialogFooter>
        {guard.confirm}
      </PinnedAlertDialogContent>
    </AlertDialog>
  )
}
