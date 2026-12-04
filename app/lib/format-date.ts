/**
 * "Dec 2, 2026" from a stored ISO timestamp. Call it in loaders, so the page
 * renders the same text on the server and in the browser.
 */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

/**
 * "2026-12-02": the calendar day a moment falls on, in local time. Used to
 * group timestamps by day, the same way on the server and in the browser.
 */
export function localDayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
