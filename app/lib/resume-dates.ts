// Shared by server and browser code (kept out of the .server modules on purpose).
//
// Role dates as the resume-builder skill writes them (references/format-and-structure.md,
// "Date Formatting"): a month and the full year, "Mar 2021", with the standard
// abbreviations and no periods; "Present" for a current role. No days, seasons,
// "9/2013" or "'23".

/** The skill's standard month abbreviations, January first. */
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"] as const

/** What a current role's end date is. */
export const PRESENT = "Present"

/** A month of a year; `month` counts from 0 (January). */
export type YearMonth = { year: number; month: number }

/** { year: 2021, month: 2 } → "Mar 2021". */
export const formatMonth = ({ year, month }: YearMonth) => `${MONTHS[month]} ${year}`

/** For comparing months: later months are bigger. */
export const monthIndex = ({ year, month }: YearMonth) => year * 12 + month

/**
 * Reads a month written the skill's way ("Mar 2021") or close to it: full
 * names, other abbreviations, a trailing period ("Sep. 2021"), or "9/2021".
 * Anything else (seasons, days, two-digit years) is null.
 */
export function parseMonth(text: string | null | undefined): YearMonth | null {
  const value = (text ?? "").trim()
  const numeric = /^(\d{1,2})\s*\/\s*(\d{4})$/.exec(value)
  if (numeric) {
    const month = Number(numeric[1]) - 1
    return month >= 0 && month < 12 ? { year: Number(numeric[2]), month } : null
  }
  const named = /^([a-z]+)\.?,?\s+(\d{4})$/i.exec(value)
  if (!named) return null
  const name = named[1].toLowerCase()
  if (name.length < 3) return null
  const month = MONTHS.findIndex((m, i) => FULL_NAMES[i].startsWith(name) || m.toLowerCase() === name)
  return month === -1 ? null : { year: Number(named[2]), month }
}

const FULL_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
]

/** Whether a role's end date means it's current: "Present", or "Current" and the like. */
export const isPresent = (text: string | null | undefined) =>
  /^(present|current|now|ongoing|today)$/i.test((text ?? "").trim())
