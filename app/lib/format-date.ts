/**
 * "Dec 2, 2026" from a stored ISO timestamp, in the given timezone (Anvil's
 * setting, getTimeZone()). Call it in loaders, so the page renders the same
 * text on the server and in the browser.
 */
export function formatDate(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone })
}

/**
 * "2026-12-02": the calendar day a moment falls on. With a timezone, the day
 * there; without, the day in this runtime's local time (right for dates a date
 * picker made, which are local midnights).
 */
export function localDayKey(date: Date, timeZone?: string): string {
  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(date)
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
    return `${get("year")}-${get("month")}-${get("day")}`
  }
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "2026-12-02" back to a Date at local midnight, the way a date picker gives days. */
export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}
