import { useId, useMemo } from "react"
import { useFetcher } from "react-router"

import { PREFERENCES_ACTION } from "~/components/app-shell/sidebar/sidebar-preferences"
import { Label } from "~/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import { Switch } from "~/components/ui/switch"
import { useT } from "~/lib/i18n"
import { timeZoneLabel, timeZoneOptions, type TimeZoneSetting } from "~/lib/locale"
import { SettingsCard, SettingsSection } from "./settings-card"
import { SETTINGS_IDS } from "./settings-nav"

const AUTO = "auto"

/** Settings for the whole app that aren't about agents or data: the timezone, and whether agents may estimate numbers. */
export function GeneralSection({ timeZone, allowEstimates }: { timeZone: TimeZoneSetting; allowEstimates: boolean }) {
  const t = useT()
  return (
    <SettingsSection id={SETTINGS_IDS.general} title={t("general.title")} description={t("general.description")}>
      <TimeZoneCard setting={timeZone} />
      <EstimatesCard allow={allowEstimates} />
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
