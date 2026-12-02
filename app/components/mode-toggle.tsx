import { useEffect, useState } from "react"
import { useRouteLoaderData } from "react-router"
import { IconDeviceDesktop, IconMoon, IconSun } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { applyTheme, parseTheme, type Theme } from "~/lib/theme"
import type { loader as rootLoader } from "~/root"

/** Sun/moon button that picks light, dark, or the system setting. */
export function ModeToggle() {
  const saved = useRouteLoaderData<typeof rootLoader>("root")?.theme
  const [theme, setTheme] = useState<Theme>(parseTheme(saved))
  // Follow the server's value when it changes (the startup screen may restore it).
  useEffect(() => setTheme(parseTheme(saved)), [saved])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
        <IconSun className="scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
        <IconMoon className="absolute scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
        <span className="sr-only">Toggle theme</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value) => {
            const next = parseTheme(value as string)
            setTheme(next)
            applyTheme(next)
          }}
        >
          <DropdownMenuRadioItem value="light">
            <IconSun />
            Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <IconMoon />
            Dark
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <IconDeviceDesktop />
            System
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
