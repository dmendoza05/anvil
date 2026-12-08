import { useState } from "react"
import { IconCalendarMonth, IconChevronLeft, IconChevronRight } from "@tabler/icons-react"

import { useToday } from "~/components/date-picker"
import { Button } from "~/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { formatMonth, monthIndex, MONTHS, type YearMonth } from "~/lib/resume-dates"
import { cn } from "~/lib/utils"

/**
 * A month of a year picked from a grid, for resume dates: a year with arrows
 * either side, then its twelve months. Submits as `name` in the resume's
 * format, "Mar 2021" (empty when none is picked). Months after `max` (this
 * month unless given), or before `min`, can't be picked.
 */
export function MonthPicker({
  id,
  name,
  value,
  onChange,
  min,
  max: maxProp,
  placeholder = "Pick a month",
  disabled,
  required,
  "aria-describedby": describedBy,
}: {
  id?: string
  name: string
  value: YearMonth | null
  onChange: (value: YearMonth) => void
  min?: YearMonth | null
  /** The latest month that can be picked: this month unless given (a future one for an expected date). */
  max?: YearMonth
  placeholder?: string
  disabled?: boolean
  /** Checked on submit, like a required input: the browser says to pick a month. */
  required?: boolean
  "aria-describedby"?: string
}) {
  const today = useToday()
  const thisMonth: YearMonth = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 }
  const max = maxProp ?? thisMonth
  const [open, setOpen] = useState(false)
  // The year the grid shows: the picked month's, else this year (or the latest one allowed, if earlier).
  const startYear = Math.min(thisMonth.year, max.year)
  const [year, setYear] = useState(value?.year ?? startYear)
  const allowed = (month: YearMonth) =>
    monthIndex(month) <= monthIndex(max) && (!min || monthIndex(month) >= monthIndex(min))

  return (
    <div className="relative">
      {/*
       * Holds the value for the form. It's a (visually hidden) text input so a
       * required picker stops the submit like any other field; focusing it
       * moves focus to the button.
       */}
      <input
        tabIndex={-1}
        aria-hidden
        name={name}
        value={value ? formatMonth(value) : ""}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        onFocus={() => document.getElementById(id ?? "")?.focus()}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0"
      />
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) setYear(value?.year ?? min?.year ?? startYear)
          setOpen(next)
        }}
      >
        <PopoverTrigger
          disabled={disabled}
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              aria-describedby={describedBy}
              className={cn("w-full justify-start font-normal", !value && "text-muted-foreground")}
            />
          }
        >
          <IconCalendarMonth />
          {value ? formatMonth(value) : placeholder}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-3">
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Previous year"
              disabled={min ? year <= min.year : false}
              onClick={() => setYear((y) => y - 1)}
            >
              <IconChevronLeft />
            </Button>
            <span className="text-sm font-medium tabular-nums" aria-live="polite">
              {year}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Next year"
              disabled={year >= max.year}
              onClick={() => setYear((y) => y + 1)}
            >
              <IconChevronRight />
            </Button>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1">
            {MONTHS.map((label, month) => {
              const option = { year, month }
              const selected = value?.year === year && value.month === month
              return (
                <Button
                  key={label}
                  type="button"
                  size="sm"
                  variant={selected ? "default" : "ghost"}
                  disabled={!allowed(option)}
                  aria-pressed={selected}
                  aria-label={formatMonth(option)}
                  onClick={() => {
                    onChange(option)
                    setOpen(false)
                  }}
                >
                  {label}
                </Button>
              )
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
