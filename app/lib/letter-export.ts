/**
 * What an exported cover letter looks like, in the skill's business-letter
 * format: your name and contact details, the date, the recipient block, then
 * the letter (greeting to signature). Shared by the PDF and the .txt download.
 */

export type Sender = {
  name: string
  location?: string
  email?: string
  website?: string
  linkedin?: string
  github?: string
}

export type LetterExport = {
  sender: Sender
  /** Contact details on one line, like the resume's header. */
  contacts: string[]
  date: string
  /** Name, title, company: whatever is known. */
  recipient: string[]
  paragraphs: string[]
}

export function letterExport({
  sender,
  company,
  recipientName,
  recipientTitle,
  letter,
  date = new Date(),
}: {
  sender: Sender
  company: string
  recipientName: string | null
  recipientTitle: string | null
  letter: string
  date?: Date
}): LetterExport {
  return {
    sender,
    contacts: [sender.location, sender.email, sender.website, sender.linkedin, sender.github].filter(
      (c): c is string => Boolean(c),
    ),
    date: date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    recipient: [recipientName, recipientTitle, company].filter((r): r is string => Boolean(r)),
    paragraphs: letter
      .replace(/\r\n?/g, "\n")
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean),
  }
}

export function letterAsText(e: LetterExport): string {
  return [
    [e.sender.name, e.contacts.join(" | ")].filter(Boolean).join("\n"),
    e.date,
    e.recipient.join("\n"),
    ...e.paragraphs,
  ]
    .filter(Boolean)
    .join("\n\n")
    .concat("\n")
}

/** "Jane Doe Cover Letter - Acme.pdf", without characters file systems reject. */
export function letterFileName(name: string, company: string, extension: "pdf" | "txt"): string {
  const base = [`${name || "My"} Cover Letter`, company].filter(Boolean).join(" - ")
  return `${base.replace(/[\\/:*?"<>|]+/g, "").trim()}.${extension}`
}

/** Saves a blob as a download. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
