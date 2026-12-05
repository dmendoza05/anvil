// Shared by server and browser code (kept out of the .server modules on purpose).

/** The parts of a job posting an application keeps. Each is the user's (or the AI's) text, or null. */
export type JobPostingParts = {
  jobDescription: string | null
  responsibilities: string | null
  location: string | null
  workType: string | null
  mustHaves: string | null
  niceToHaves: string | null
}

/** The form's names for the parts, and the limits the database checks. */
export const POSTING_FIELDS = {
  jobDescription: { label: "Description", max: 50_000 },
  responsibilities: { label: "Responsibilities", max: 20_000 },
  location: { label: "Location", max: 200 },
  workType: { label: "Work type", max: 100 },
  mustHaves: { label: "Must-haves", max: 20_000 },
  niceToHaves: { label: "Nice-to-haves", max: 20_000 },
} as const satisfies Record<keyof JobPostingParts, { label: string; max: number }>

/**
 * The whole posting as one text, for keyword matching and analysis, or null
 * when there's none. Each part gets a heading the matcher knows
 * (job-match.ts): "Requirements" counts in full, "Nice to have" at half.
 */
export function jobPostingText(parts: Partial<JobPostingParts>): string | null {
  const text = (value: string | null | undefined) => value?.trim() || null
  const sections = [
    text(parts.location) && `Location: ${text(parts.location)}`,
    text(parts.workType) && `Work type: ${text(parts.workType)}`,
    text(parts.jobDescription),
    text(parts.responsibilities) && `Responsibilities\n${text(parts.responsibilities)}`,
    text(parts.mustHaves) && `Requirements\n${text(parts.mustHaves)}`,
    text(parts.niceToHaves) && `Nice to have\n${text(parts.niceToHaves)}`,
  ].filter(Boolean)
  return sections.length ? sections.join("\n\n") : null
}

/**
 * What's wrong with a job posting link typed in the URL tab, or null when it
 * looks fine (or is still empty). The browser checks it as the user types; the
 * server checks again (extractTextFromUrl), and also refuses private addresses.
 */
export function jobUrlProblem(input: string): string | null {
  const value = input.trim()
  if (!value) return null
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(value)) return "Enter the full link, starting with https://."
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return "That isn't a valid link. Copy it from the browser's address bar."
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "Links must start with http:// or https://."
  if (url.username || url.password) return "Links can't contain a username or password."
  // A public site's name has a dot in it: "company.com", not "localhost" or "careers".
  const host = url.hostname.replace(/\.$/, "")
  if (!host.includes(".") || host.startsWith(".") || /\.\./.test(host)) {
    return "That link's site name looks incomplete, like company.com."
  }
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
    return "Anvil can't open LinkedIn job pages: they need you signed in. Copy the posting and paste it on the Text tab."
  }
  return null
}
