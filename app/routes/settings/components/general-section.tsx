import { useId, useMemo } from "react"
import { useFetcher, useRouteLoaderData } from "react-router"

import { PREFERENCES_ACTION } from "~/components/app-shell/sidebar/sidebar-preferences"
import { Label } from "~/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import { Switch } from "~/components/ui/switch"
import { useClaudeChatAvailable } from "~/components/app-shell/claude-chat"
import { isListLayout, LIST_LAYOUTS, type ListLayout } from "~/lib/application-list"
import { CHAT_BUBBLE, CHAT_BUTTONS, chatBubbleRule, DEFAULT_CHAT_BUTTONS, isChatBubble, isChatButtons } from "~/lib/chat-buttons"
import { useT } from "~/lib/i18n"
import type { loader as rootLoader } from "~/root"
import { timeZoneLabel, timeZoneOptions, type TimeZoneSetting } from "~/lib/locale"
import { SettingsCard, SettingsSection } from "./settings-card"
import { SETTINGS_IDS } from "./settings-nav"

const AUTO = "auto"

/**
 * Settings for the whole app that aren't about agents or data: the timezone, whether agents may
 * estimate numbers, the chat buttons, and the layout status pages open in.
 */
export function GeneralSection({
  timeZone,
  allowEstimates,
  statusLayout,
}: {
  timeZone: TimeZoneSetting
  allowEstimates: boolean
  statusLayout: ListLayout
}) {
  const t = useT()
  return (
    <SettingsSection id={SETTINGS_IDS.general} title={t("general.title")} description={t("general.description")}>
      <TimeZoneCard setting={timeZone} />
      <EstimatesCard allow={allowEstimates} />
      <ChatButtonsCard />
      <StatusLayoutCard layout={statusLayout} />
    </SettingsSection>
  )
}

/** The timezone dates and calendar days are shown in: the browser's (auto), or one picked here. */
function TimeZoneCard({ setting }: { setting: TimeZoneSetting }) {
  const t = useT()
  const id = useId()
  const fetcher = useFetcher()
  const auto = setting.detected ?? setting.effective
  // Show the choice at once, before the server confirms it.
  const pending = fetcher.formData?.get("zone")
  const value = typeof pending === "string" ? pending : setting.mode === "manual" && setting.zone ? setting.zone : AUTO

  const items = useMemo(
    () => ({
      [AUTO]: auto ? t("timezone.auto", { zone: timeZoneLabel(auto) }) : t("timezone.autoPlain"),
      ...Object.fromEntries(timeZoneOptions(setting.zone, auto).map((z) => [z, timeZoneLabel(z)])),
    }),
    [setting.zone, auto, t],
  )

  return (
    <SettingsCard id={SETTINGS_IDS.timezone} title={t("timezone.title")} description={t("timezone.description")}>
      <div className="flex flex-col gap-2">
        <Select
          value={value}
          items={items}
          onValueChange={(zone) => {
            if (zone) fetcher.submit({ intent: "timezone", zone }, { method: "post", action: PREFERENCES_ACTION })
          }}
        >
          <SelectTrigger id={id} aria-label={t("timezone.title")} className="w-full max-w-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            {Object.entries(items).map(([zone, label]) => (
              <SelectItem key={zone} value={zone}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{t("timezone.hint")}</p>
      </div>
    </SettingsCard>
  )
}

/**
 * Whether AI agents may estimate a number the user hasn't given when a bullet
 * needs one. Off, they ask or leave it out. Saved with the data, so the MCP
 * server and background runs follow it too.
 */
function EstimatesCard({ allow }: { allow: boolean }) {
  const t = useT()
  const id = useId()
  const fetcher = useFetcher()
  // Show the choice at once, before the server confirms it.
  const pending = fetcher.formData?.get("allow")
  const checked = typeof pending === "string" ? pending === "on" : allow

  return (
    <SettingsCard
      id={SETTINGS_IDS.estimates}
      title={t("estimates.title")}
      description={t("estimates.description")}
      aside={
        <div className="flex items-center gap-2">
          <Label htmlFor={id} className="text-sm text-muted-foreground">
            {checked ? t("common.on") : t("common.off")}
          </Label>
          <Switch
            id={id}
            aria-label={t("estimates.title")}
            checked={checked}
            onCheckedChange={(on) =>
              fetcher.submit({ intent: "estimates", allow: on ? "on" : "off" }, { method: "post", action: PREFERENCES_ACTION })
            }
          />
        </div>
      }
    >
      <p className="text-xs text-muted-foreground">{checked ? t("estimates.onHint") : t("estimates.offHint")}</p>
    </SettingsCard>
  )
}

/**
 * Which "Chat with Claude" buttons show: the one in the header, the round one
 * in the bottom-right corner, or both; and, with both, when the corner one
 * shows (alone, it always does). Only with Claude Code available, as the buttons are.
 */
function ChatButtonsCard() {
  const t = useT()
  const buttonsId = useId()
  const bubbleId = useId()
  const fetcher = useFetcher()
  const claude = useClaudeChatAvailable()
  const root = useRouteLoaderData<typeof rootLoader>("root")
  // Show a choice at once, before the server confirms it.
  const pendingButtons = fetcher.formData?.get("buttons")
  const pendingBubble = fetcher.formData?.get("bubble")
  const buttons = isChatButtons(pendingButtons) ? pendingButtons : (root?.chatButtons ?? DEFAULT_CHAT_BUTTONS)
  const bubble = isChatBubble(pendingBubble) ? pendingBubble : chatBubbleRule(root?.chatBubble ?? null, buttons)
  const buttonItems = Object.fromEntries(CHAT_BUTTONS.map((b) => [b, t(`chatButtons.${b}`)]))
  const bubbleItems = Object.fromEntries(CHAT_BUBBLE.map((b) => [b, t(`chatButtons.bubble.${b}`)]))
  const save = (fields: Record<string, string>) =>
    fetcher.submit(fields, { method: "post", action: PREFERENCES_ACTION })

  if (!claude) return null
  return (
    <SettingsCard id={SETTINGS_IDS.chatButtons} title={t("chatButtons.title")} description={t("chatButtons.description")}>
      <div className="flex flex-col gap-4">
        <Select
          value={buttons}
          items={buttonItems}
          onValueChange={(value) => {
            if (value) save({ intent: "chat-buttons", buttons: value })
          }}
        >
          <SelectTrigger id={buttonsId} aria-label={t("chatButtons.title")} className="w-full max-w-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CHAT_BUTTONS.map((b) => (
              <SelectItem key={b} value={b}>
                {buttonItems[b]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {buttons === "both" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={bubbleId}>{t("chatButtons.bubble.title")}</Label>
            <Select
              value={bubble}
              items={bubbleItems}
              onValueChange={(value) => {
                if (value) save({ intent: "chat-bubble", bubble: value })
              }}
            >
              <SelectTrigger id={bubbleId} className="w-full max-w-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHAT_BUBBLE.map((b) => (
                  <SelectItem key={b} value={b}>
                    {bubbleItems[b]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {t(`chatButtons.bubble.${bubble}Hint`)}
            </p>
          </div>
        )}
      </div>
    </SettingsCard>
  )
}

/**
 * The layout the status pages (and Archived) open in: rows or a grid of cards.
 * The toggle on those pages still switches it for a visit.
 */
function StatusLayoutCard({ layout: saved }: { layout: ListLayout }) {
  const t = useT()
  const id = useId()
  const fetcher = useFetcher()
  // Show the choice at once, before the server confirms it.
  const pending = fetcher.formData?.get("layout")
  const layout = isListLayout(pending) ? pending : saved
  const items = Object.fromEntries(LIST_LAYOUTS.map((l) => [l, t(`statusLayout.${l}`)]))

  return (
    <SettingsCard id={SETTINGS_IDS.statusLayout} title={t("statusLayout.title")} description={t("statusLayout.description")}>
      <div className="flex flex-col gap-2">
        <Select
          value={layout}
          items={items}
          onValueChange={(value) => {
            if (value) fetcher.submit({ intent: "status-layout", layout: value }, { method: "post", action: PREFERENCES_ACTION })
          }}
        >
          <SelectTrigger id={id} aria-label={t("statusLayout.title")} className="w-full max-w-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LIST_LAYOUTS.map((l) => (
              <SelectItem key={l} value={l}>
                {items[l]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{t(`statusLayout.${layout}Hint`)}</p>
      </div>
    </SettingsCard>
  )
}
