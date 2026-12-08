import type { CustomEntry } from "~/lib/db/profile.server"

// The fields of a custom section's entry. Name and Description are every
// entry's; the others are optional, added to an entry from the form's
// "Add field" menu.

export type OptionalEntryField = "subtitle" | "date" | "location" | "url" | "technologies"

export const OPTIONAL_ENTRY_FIELDS: {
  field: OptionalEntryField
  label: string
  /** What it's for, in the "Add field" menu. */
  hint: string
  placeholder: string
  max: number
}[] = [
  {
    field: "subtitle",
    label: "Subtitle",
    hint: "The issuer, organization or your role",
    placeholder: "Amazon Web Services",
    max: 200,
  },
  { field: "date", label: "Date", hint: "When you got it, or a date range", placeholder: "May 2024, or 2022 – 2024", max: 100 },
  { field: "location", label: "Location", hint: "Where it took place", placeholder: "Austin, TX", max: 200 },
  { field: "url", label: "Link", hint: "A credential, publication or recording", placeholder: "https://…", max: 2000 },
  {
    field: "technologies",
    label: "Technologies",
    hint: "Tools or skills it used",
    placeholder: "Python, AWS, Terraform",
    max: 1000,
  },
]

/** The optional fields an entry has a value in. */
export function fieldsOf(entry: CustomEntry): OptionalEntryField[] {
  return OPTIONAL_ENTRY_FIELDS.map((f) => f.field).filter((field) =>
    field === "technologies" ? (entry.technologies?.length ?? 0) > 0 : Boolean(entry[field]),
  )
}

/**
 * The optional fields a new entry starts with: the ones the section's other
 * entries use, so they come out alike. Subtitle and Date when it has none yet.
 */
export function fieldsForNewEntry(entries: CustomEntry[]): OptionalEntryField[] {
  if (entries.length === 0) return ["subtitle", "date"]
  const used = new Set(entries.flatMap(fieldsOf))
  return OPTIONAL_ENTRY_FIELDS.map((f) => f.field).filter((field) => used.has(field))
}

/** An optional field's value as its form input holds it. */
export function fieldValue(entry: CustomEntry | undefined, field: OptionalEntryField): string {
  if (!entry) return ""
  return field === "technologies" ? (entry.technologies ?? []).join(", ") : (entry[field] ?? "")
}

/** The muted part after an entry's name: "Amazon Web Services, Seattle, WA". */
export function entryContext(entry: CustomEntry): string {
  return [entry.subtitle, entry.location].filter(Boolean).join(", ")
}
