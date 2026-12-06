import { useEffect, useId, useState } from "react"

import { MonthPicker } from "~/components/month-picker"
import { Checkbox } from "~/components/ui/checkbox"
import { Label } from "~/components/ui/label"
import { isPresent, monthIndex, parseMonth, PRESENT, type YearMonth } from "~/lib/resume-dates"

/**
 * A role's Start and End months, picked from a month grid so they're always in
 * the resume's format ("Mar 2021"), and "I work here now", which makes the end
 * "Present". Posted as `start` and `end`. A saved date the pickers can't read
 * ("Summer 2020") is shown under its field, to be picked again.
 */
export function RoleDatesFields({
  initialStart,
  initialEnd,
  disabled,
  onChange,
}: {
  initialStart?: string
  initialEnd?: string
  disabled?: boolean
  /** Told the dates as they're picked: the start, and the end or "Present" (null while not picked). */
  onChange?: (dates: { start: YearMonth | null; end: YearMonth | typeof PRESENT | null }) => void
}) {
  const id = useId()
  const [start, setStart] = useState<YearMonth | null>(() => parseMonth(initialStart))
  const [current, setCurrent] = useState(() => isPresent(initialEnd))
  const [end, setEnd] = useState<YearMonth | null>(() => parseMonth(initialEnd))
  useEffect(() => {
    onChange?.({ start, end: current ? PRESENT : end })
  }, [start, end, current])
  const oldStart = initialStart && !start ? initialStart : null
  const oldEnd = initialEnd && !end && !isPresent(initialEnd) ? initialEnd : null

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-start`}>Start</Label>
          <MonthPicker
            id={`${id}-start`}
            name="start"
            value={start}
            required
            disabled={disabled}
            aria-describedby={oldStart ? `${id}-old-start` : undefined}
            onChange={(month) => {
              setStart(month)
              // An end before the new start can't stay.
              if (end && monthIndex(end) < monthIndex(month)) setEnd(null)
            }}
          />
          {oldStart && <OldDate id={`${id}-old-start`} text={oldStart} />}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-end`}>End</Label>
          {current ? (
            <>
              <input type="hidden" name="end" value={PRESENT} />
              <div
                id={`${id}-end`}
                className="flex h-8 items-center rounded-2xl bg-input/50 px-2.5 text-sm text-muted-foreground"
              >
                {PRESENT}
              </div>
            </>
          ) : (
            <MonthPicker
              id={`${id}-end`}
              name="end"
              value={end}
              onChange={setEnd}
              min={start}
              required
              disabled={disabled}
              aria-describedby={oldEnd ? `${id}-old-end` : undefined}
            />
          )}
          {oldEnd && !current && <OldDate id={`${id}-old-end`} text={oldEnd} />}
        </div>
      </div>
      <Label className="flex items-center gap-2 self-end text-sm font-normal">
        <Checkbox checked={current} onCheckedChange={(checked) => setCurrent(checked === true)} disabled={disabled} />
        I work here now
      </Label>
    </div>
  )
}

function OldDate({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} className="text-xs text-muted-foreground">
      Was “{text}”. Pick the month.
    </p>
  )
}
