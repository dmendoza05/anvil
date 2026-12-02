/**
 * "Dec 2, 2026" from a stored ISO timestamp. Call it in loaders, so the page
 * renders the same text on the server and in the browser.
 */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}
