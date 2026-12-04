import { useEffect, useState } from "react"
import { Switch } from "@base-ui/react/switch"
import { IconMoon, IconSun } from "@tabler/icons-react"
import { cn } from "cn"

import { useT } from "~/lib/i18n"
import { applyTheme } from "~/lib/theme"

/** Light/dark switch. Reads the page's current look, so a saved "system" choice shows whichever one is active. */
export function ModeToggle({ className }: { className?: string }) {
  const t = useT()
  const [dark, setDark] = useState(false)

  // Follow the <html> class: it changes on toggle, on boot-screen restore, and with the OS for "system".
  useEffect(() => {
    const html = document.documentElement
    const sync = () => setDark(html.classList.contains("dark"))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(html, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])

  return (
    <Switch.Root
      checked={dark}
      onCheckedChange={(checked) => applyTheme(checked ? "dark" : "light")}
      aria-label={t("shell.darkMode")}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-input p-0.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30 data-checked:bg-primary",
        className
      )}
    >
      <Switch.Thumb className="pointer-events-none flex size-5 items-center justify-center rounded-full bg-background text-foreground shadow-sm transition-transform data-checked:translate-x-5">
        {dark ? <IconMoon className="size-3" /> : <IconSun className="size-3" />}
      </Switch.Thumb>
    </Switch.Root>
  )
}
