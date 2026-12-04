import { useEffect, useId } from "react"
import { useFetcher, useRouteLoaderData } from "react-router"
import { IconExternalLink, IconMessageCircle } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { Label } from "~/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import { LANGUAGE_INFO, LANGUAGES, useLanguage, useT } from "~/lib/i18n"
import { GITHUB_URL } from "~/lib/links"
import { detectTimeZone } from "~/lib/locale"
import type { loader as rootLoader } from "~/root"

export const PREFERENCES_ACTION = "/api/preferences"

/**
 * In auto mode, tells the server the browser's timezone when it differs from
 * the last one reported, so dates follow you when you travel. Mounted by the
 * app shell on every page.
 */
export function useTimeZoneSync() {
  const setting = useRouteLoaderData<typeof rootLoader>("root")?.timeZone
  const { submit, state } = useFetcher()
  const mode = setting?.mode
  const detected = setting?.detected

  useEffect(() => {
    if (mode !== "auto" || state !== "idle") return
    const zone = detectTimeZone()
    if (zone && zone !== detected) {
      submit({ intent: "detected-timezone", zone }, { method: "post", action: PREFERENCES_ACTION })
    }
  }, [mode, detected, state, submit])
}

/** The interface language, which AI agents write in too. Each language is named in itself. */
export function LanguageSetting() {
  const t = useT()
  const id = useId()
  const current = useLanguage()
  const fetcher = useFetcher()
  // Show the choice at once, before the page comes back in it.
  const pending = fetcher.formData?.get("language")
  const value = typeof pending === "string" ? pending : current

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="font-medium">
          {t("menu.language")}
        </Label>
        <p className="text-xs text-muted-foreground">{t("menu.languageHint")}</p>
      </div>
      <Select
        value={value}
        items={Object.fromEntries(LANGUAGES.map((l) => [l, LANGUAGE_INFO[l].native]))}
        onValueChange={(language) => {
          if (language) fetcher.submit({ intent: "language", language }, { method: "post", action: PREFERENCES_ACTION })
        }}
      >
        <SelectTrigger id={id} size="sm" className="max-w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LANGUAGES.map((language) => (
            <SelectItem key={language} value={language} lang={LANGUAGE_INFO[language].tag}>
              {LANGUAGE_INFO[language].native}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** Opens a new GitHub issue, with which Anvil and browser this is filled in (in English, for the maintainers). */
export function FeedbackLink({ onOpen }: { onOpen?: () => void }) {
  const t = useT()
  const version = useRouteLoaderData<typeof rootLoader>("root")?.version

  const open = () => {
    const body = [
      "**What happened, or what would you like?**",
      "",
      "",
      "**What did you expect instead?**",
      "",
      "",
      "---",
      `Anvil: ${version ?? "unknown version"}`,
      `Language: ${t.language}`,
      `Browser: ${navigator.userAgent}`,
    ].join("\n")
    window.open(`${GITHUB_URL}/issues/new?body=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer")
    onOpen?.()
  }

  return (
    <Button type="button" variant="ghost" size="sm" className="justify-start" onClick={open}>
      <IconMessageCircle />
      {t("menu.giveFeedback")}
      <IconExternalLink className="ml-auto text-muted-foreground" />
    </Button>
  )
}
