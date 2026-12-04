import { useEffect } from "react"
import { useSearchParams } from "react-router"
import { IconPlus } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { isProviderId, PROVIDER_IDS, PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import { useT } from "~/lib/i18n"
import { keyCardId } from "./settings-nav"

const PARAM = "add"

/** What the sections need to show and add providers. */
export type ProviderAdder = {
  /** Providers on the page: set up, or being added. */
  shown: ProviderId[]
  adding: ProviderId | null
  onAdd: (id: ProviderId) => void
  onCancel: () => void
}

/**
 * The provider being added: picked from "Add provider" but without a key yet.
 * Kept in the URL (?add=openai), so both sections see it and a reload keeps it.
 */
export function useAddingProvider() {
  const [searchParams, setSearchParams] = useSearchParams()
  const value = searchParams.get(PARAM)
  const adding: ProviderId | null = isProviderId(value) ? value : null

  const set = (id: ProviderId | null) =>
    setSearchParams(
      (params) => {
        if (id) params.set(PARAM, id)
        else params.delete(PARAM)
        return params
      },
      { replace: true, preventScrollReset: true },
    )

  return { adding, start: (id: ProviderId) => set(id), cancel: () => set(null) }
}

/** Once a provider is picked, bring its card into view and put the cursor in its first field. */
export function useRevealAdding(adding: ProviderId | null) {
  useEffect(() => {
    if (!adding) return
    const frame = requestAnimationFrame(() => {
      const card = document.getElementById(keyCardId(adding))
      if (!card) return
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      card.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" })
      card.querySelector<HTMLInputElement>("input:not([type=hidden]):not(:disabled)")?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [adding])
}

/** "Add provider": a menu of the providers not added yet. Hidden when every one is. */
export function AddProviderButton({
  shown,
  onAdd,
  variant = "outline",
}: {
  /** Providers already on the page (set up, or being added). */
  shown: ProviderId[]
  onAdd: (id: ProviderId) => void
  variant?: "outline" | "default"
}) {
  const t = useT()
  const addable = PROVIDER_IDS.filter((id) => !shown.includes(id))
  if (addable.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant={variant} size="sm" />}>
        <IconPlus />
        {t("providers.add")}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("providers.menuLabel")}</DropdownMenuLabel>
          {addable.map((id) => (
            <DropdownMenuItem key={id} onClick={() => onAdd(id)} className="flex-col items-start gap-0.5">
              <span className="font-medium">{PROVIDERS[id].name}</span>
              <span className="text-xs text-muted-foreground">{t(`provider.${id}.description`)}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
