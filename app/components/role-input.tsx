import { Autocomplete } from "@base-ui/react/autocomplete"

import { Input } from "~/components/ui/input"
import { SUGGESTED_ROLES, TARGET_ROLE_MAX } from "~/lib/target-role"

/**
 * A free-text role field that suggests common roles as the user types (Base
 * UI's Autocomplete, rendering our shadcn Input). Any text is accepted:
 * picking a suggestion only fills it in. Submits as `name`. Used in
 * onboarding and in the sidebar's "New profile" popup.
 */
export function RoleInput({
  id,
  name,
  defaultValue,
  className,
  required = true,
  autoFocus = true,
  onValueChange,
}: {
  id: string
  name: string
  defaultValue?: string
  className?: string
  required?: boolean
  autoFocus?: boolean
  onValueChange?: (value: string) => void
}) {
  return (
    <Autocomplete.Root
      items={SUGGESTED_ROLES}
      defaultValue={defaultValue}
      onValueChange={(value) => onValueChange?.(value)}
      openOnInputClick
    >
      <Autocomplete.Input
        id={id}
        name={name}
        required={required}
        autoFocus={autoFocus}
        maxLength={TARGET_ROLE_MAX}
        placeholder="e.g. Senior Frontend Engineer"
        render={<Input className={className} />}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={6} className="isolate z-50">
          <Autocomplete.Popup className="max-h-[min(18rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/5 duration-100 data-[ending-style]:animate-out data-[ending-style]:fade-out-0 data-[starting-style]:animate-in data-[starting-style]:fade-in-0 data-[empty]:hidden dark:ring-foreground/10">
            <Autocomplete.List>
              {(role: string) => (
                <Autocomplete.Item
                  key={role}
                  value={role}
                  className="flex min-h-8 cursor-default items-center rounded-lg px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  {role}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
