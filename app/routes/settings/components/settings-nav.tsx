import { useEffect, useState } from "react"

import { PROVIDER_IDS, PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import { useT, type Translator } from "~/lib/i18n"
import { cn } from "~/lib/utils"

/** The ids the Settings sections and cards carry, so the nav can link to them. */
export const SETTINGS_IDS = {
  general: "settings-general",
  timezone: "settings-timezone",
  estimates: "settings-estimates",
  chatButtons: "settings-chat-buttons",
  statusLayout: "settings-status-layout",
  agents: "settings-agents",
  claudeCode: "settings-claude-code",
  providers: "settings-providers",
  apiKeys: "settings-api-keys",
  storage: "settings-storage",
  database: "settings-database",
  dangerZone: "settings-danger-zone",
  cleanup: "settings-cleanup",
  browser: "settings-browser",
  resetSettings: "settings-reset-settings",
  deleteKeys: "settings-delete-keys",
  deleteAll: "settings-delete-all",
} as const

/** The card in API keys for one provider. */
export function keyCardId(provider: ProviderId): string {
  return `settings-key-${provider}`
}

type NavItem = { id: string; label: string }
type NavGroup = NavItem & { items: NavItem[] }

/**
 * What the nav lists. The agent cards only show on the computer Anvil runs on,
 * and API keys only lists the providers on the page (`providers`). The chat
 * buttons card only shows when the chat is available (`chat`).
 */
export function settingsNav(t: Translator, local: boolean, providers: ProviderId[], chat: boolean): NavGroup[] {
  return [
    {
      id: SETTINGS_IDS.general,
      label: t("settingsNav.general"),
      items: [
        { id: SETTINGS_IDS.timezone, label: t("settingsNav.timezone") },
        { id: SETTINGS_IDS.estimates, label: t("settingsNav.estimates") },
        ...(chat ? [{ id: SETTINGS_IDS.chatButtons, label: t("settingsNav.chatButtons") }] : []),
        { id: SETTINGS_IDS.statusLayout, label: t("settingsNav.statusLayout") },
      ],
    },
    {
      id: SETTINGS_IDS.agents,
      label: t("settingsNav.agents"),
      items: local
        ? [
            { id: SETTINGS_IDS.claudeCode, label: "Claude Code" },
            { id: SETTINGS_IDS.providers, label: t("settingsNav.providers") },
          ]
        : [],
    },
    {
      id: SETTINGS_IDS.apiKeys,
      label: t("settingsNav.apiKeys"),
      items: local
        ? PROVIDER_IDS.filter((id) => providers.includes(id)).map((id) => ({ id: keyCardId(id), label: PROVIDERS[id].name }))
        : [],
    },
    {
      id: SETTINGS_IDS.storage,
      label: t("settingsNav.storage"),
      items: [{ id: SETTINGS_IDS.database, label: t("settingsNav.database") }],
    },
    {
      id: SETTINGS_IDS.dangerZone,
      label: t("settingsNav.dangerZone"),
      items: [
        { id: SETTINGS_IDS.cleanup, label: t("settingsNav.cleanup") },
        { id: SETTINGS_IDS.browser, label: t("settingsNav.browser") },
        { id: SETTINGS_IDS.resetSettings, label: t("settingsNav.resetSettings") },
        ...(local ? [{ id: SETTINGS_IDS.deleteKeys, label: t("settingsNav.deleteKeys") }] : []),
        { id: SETTINGS_IDS.deleteAll, label: t("settingsNav.deleteAll") },
      ],
    },
  ]
}

/** The nearest ancestor that scrolls: the app shell's content area. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node
  }
  return null
}

/** The id of the last target whose top has scrolled past the top of the content area. */
function useActiveId(ids: string[]) {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  const key = ids.join(" ")

  useEffect(() => {
    const targets = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null)
    const scroller = targets[0] && scrollParent(targets[0])
    if (!scroller) return

    let frame = 0
    const update = () => {
      frame = 0
      const top = scroller.getBoundingClientRect().top
      // At the very bottom the last cards can never reach the top, so the last one wins.
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
        setActive(targets[targets.length - 1].id)
        return
      }
      let current = targets[0].id
      for (const el of targets) {
        if (el.getBoundingClientRect().top - top <= 48) current = el.id
        else break
      }
      setActive(current)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    scroller.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      scroller.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      if (frame) cancelAnimationFrame(frame)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return [active, setActive] as const
}

/** A link's click handler that scrolls to a Settings section or card and puts it in the URL. */
export function jumpToSection(id: string, onJump?: (id: string) => void) {
  return (event: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    target.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" })
    history.replaceState(history.state, "", `#${id}`)
    onJump?.(id)
  }
}

/**
 * Links to each Settings section and card. A sticky column beside the page on
 * wide screens; a sticky row of chips above it on narrow ones.
 */
export function SettingsNav({ groups, className }: { groups: NavGroup[]; className?: string }) {
  const t = useT()
  const ids = groups.flatMap((g) => [g.id, ...g.items.map((i) => i.id)])
  const [active, setActive] = useActiveId(ids)
  // A section is current when it, or one of its cards, is.
  const activeGroup = groups.find((g) => g.id === active || g.items.some((i) => i.id === active))?.id

  return (
    <nav aria-label={t("settings.sections")} className={cn("sticky top-0 z-10 lg:self-start", className)}>
      {/* Narrow screens: one scrolling row of chips. */}
      <ul className="-mx-(--shell-pad) flex gap-1.5 overflow-x-auto border-b bg-background px-(--shell-pad) py-2 lg:hidden">
        {groups.flatMap((g) => (g.items.length ? g.items : [g])).map((item) => (
          <li key={item.id} className="shrink-0">
            <a
              href={`#${item.id}`}
              onClick={jumpToSection(item.id, setActive)}
              aria-current={active === item.id ? "location" : undefined}
              className={cn(
                "block rounded-full border px-3 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground",
                active === item.id && "border-foreground/20 bg-muted text-foreground",
              )}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>

      {/* Wide screens: sections with their cards beneath. */}
      <ul className="hidden flex-col gap-4 lg:flex">
        {groups.map((group) => (
          <li key={group.id} className="flex flex-col gap-1">
            <a
              href={`#${group.id}`}
              onClick={jumpToSection(group.id, setActive)}
              aria-current={active === group.id ? "location" : undefined}
              className={cn(
                "text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                activeGroup === group.id && "text-foreground",
              )}
            >
              {group.label}
            </a>
            {group.items.length > 0 && (
              <ul className="flex flex-col border-l">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={jumpToSection(item.id, setActive)}
                      aria-current={active === item.id ? "location" : undefined}
                      className={cn(
                        "-ml-px block border-l border-transparent py-1 pl-3 text-sm text-muted-foreground transition-colors hover:text-foreground",
                        active === item.id && "border-foreground font-medium text-foreground",
                      )}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  )
}
