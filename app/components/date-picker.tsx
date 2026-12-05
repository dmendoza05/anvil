import { useState } from "react"
import { useRouteLoaderData } from "react-router"
import { IconCalendar, IconX } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { Calendar } from "~/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { fromDayKey, localDayKey } from "~/lib/format-date"
import { cn } from "~/lib/utils"
import type { loader as rootLoader } from "~/root"

/** Today as "YYYY-MM-DD", in Anvil's timezone (Settings), so the browser agrees with the server. */
export function useToday(): string {
  const zone = useRouteLoaderData<typeof rootLoader>("root")?.timeZone.effective
  return localDayKey(new Date(), zone)
}

/**
 * A day picked from a calendar, never after today. Submits as `name`, as
 * "YYYY-MM-DD" (empty when no day is picked). `min` keeps earlier days off;
 * `clearable` adds a button that removes the day.
 */
export function DatePicker({
  name,
  form,
  value,
  onChange,
  min,
  clearable,
  placeholder = "Pick a date",
  id,
  "aria-describedby": describedBy,
}: {
  name: string
  /** The form it belongs to, when it's rendered outside it. */
  form?: string
  value: string | null
  onChange: (value: string | null) => void
  min?: string | null
  clearable?: boolean
  placeholder?: string
  id?: string
  "aria-describedby"?: string
}) {
  const [open, setOpen] = useState(false)
  const today = fromDayKey(useToday())
  const selected = value ? fromDayKey(value) : undefined
  const label = selected?.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

  return (
    <div className="flex items-center gap-1">
      <input type="hidden" name={name} form={form} value={value ?? ""} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              variant="outline"
              aria-describedby={describedBy}
              className={cn("w-full justify-start font-normal", !value && "text-muted-foreground")}
            />
          }
        >
          <IconCalendar />
          {label ?? placeholder}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected ?? today}
            endMonth={today}
            disabled={[{ after: today }, ...(min ? [{ before: fromDayKey(min) }] : [])]}
            onSelect={(date) => {
              if (!date) return
              onChange(localDayKey(date))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {clearable && value && (
        <Button type="button" variant="ghost" size="icon" aria-label="Remove date" onClick={() => onChange(null)}>
          <IconX />
        </Button>
      )}
    </div>
  )
}
