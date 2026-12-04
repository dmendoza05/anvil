/**
 * The timezone Anvil shows dates in. It's stored with the data
 * (app-settings.server.ts); this file is what the browser needs too: the
 * choices and how to check them.
 */

/** An IANA timezone this JavaScript runtime knows, like "America/Los_Angeles". */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return false
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value })
    return true
  } catch {
    return false
  }
}

/** This runtime's own timezone: the browser's, in the browser. */
export function detectTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Every timezone to pick from, with the given ones first if missing (older runtimes list fewer). */
export function timeZoneOptions(...extra: (string | null | undefined)[]): string[] {
  const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : []
  const list = new Set(all)
  for (const zone of extra) if (zone) list.add(zone)
  return [...list].sort()
}

/** "America/Los_Angeles" as "America / Los Angeles". */
export function timeZoneLabel(zone: string): string {
  return zone.replace(/_/g, " ").replace(/\//g, " / ")
}

/**
 * How the timezone is chosen: "auto" follows the browser (the last one seen),
 * otherwise a zone picked in the Settings menu.
 */
export type TimeZoneSetting = {
  mode: "auto" | "manual"
  /** The zone picked, in manual mode. */
  zone: string | null
  /** The browser's zone, last reported. */
  detected: string | null
  /** The zone in use: the one picked, else the browser's, else the server's. */
  effective: string
}
