import { splitLetter, type CoverLetterFinding } from "~/lib/cover-letter-check"

/**
 * The letter as the editor holds it: one block per paragraph, so each can sit
 * beside its notes. Empty paragraphs are allowed while typing and dropped when
 * the letter is put back together.
 */
export type LetterDoc = { greeting: string; paragraphs: string[]; signOff: string }

export function toDoc(letter: string): LetterDoc {
  const { greeting, paragraphs, signOff } = splitLetter(letter)
  return { greeting: greeting ?? "", paragraphs: paragraphs.length ? paragraphs : [""], signOff: signOff ?? "" }
}

export function fromDoc(doc: LetterDoc): string {
  return [doc.greeting, ...doc.paragraphs, doc.signOff]
    .map((b) => b.trim())
    .filter(Boolean)
    .join("\n\n")
}

/** Typing a blank line inside a paragraph splits it in two. */
export function setParagraph(doc: LetterDoc, index: number, value: string): LetterDoc {
  const parts = value.split(/\n[^\S\n]*\n/)
  const paragraphs = [...doc.paragraphs]
  paragraphs.splice(index, 1, ...(parts.length > 1 ? parts.map((p) => p.replace(/^\n+/, "")) : [value]))
  return { ...doc, paragraphs }
}

/** Drops a paragraph left empty (keeping one, so there's somewhere to type). */
export function dropIfEmpty(doc: LetterDoc, index: number): LetterDoc {
  if (doc.paragraphs[index]?.trim() || doc.paragraphs.length <= 1) return doc
  return { ...doc, paragraphs: doc.paragraphs.filter((_, i) => i !== index) }
}

/**
 * Where each of the check's paragraphs is in the doc. The check splits the
 * letter itself (and skips empty blocks), so match on the text.
 */
export function paragraphIndexes(doc: LetterDoc, letter: string): number[] {
  const checked = splitLetter(letter).paragraphs
  const used = new Set<number>()
  return checked.map((text) => {
    const at = doc.paragraphs.findIndex((p, i) => !used.has(i) && p.trim() === text.trim())
    if (at >= 0) used.add(at)
    return at
  })
}

/** Which part of the letter a finding belongs to, in the doc. */
export type NotePlace = { kind: "letter" } | { kind: "greeting" } | { kind: "signOff" } | { kind: "paragraph"; index: number }

export function placeOf(finding: CoverLetterFinding, indexes: number[]): NotePlace {
  if (finding.rule === "greeting") return { kind: "greeting" }
  if (finding.rule === "sign-off") return { kind: "signOff" }
  if (finding.paragraph !== undefined && indexes[finding.paragraph] >= 0) {
    return { kind: "paragraph", index: indexes[finding.paragraph] }
  }
  return { kind: "letter" }
}

/** The excerpt as written: the check shortens long ones with "…". */
export function excerptText(excerpt: string | undefined): string | null {
  return excerpt ? excerpt.replace(/…$/, "") : null
}

/** The sentence a phrase is in: its start and end in the paragraph. */
export function sentenceAround(paragraph: string, phrase: string): [number, number] | null {
  const at = paragraph.indexOf(phrase)
  if (at < 0) return null
  const before = paragraph.slice(0, at)
  const start = Math.max(before.search(/[.!?]\s+[^.!?]*$/) + 1, 0)
  const afterMatch = paragraph.slice(at + phrase.length).match(/[.!?](\s|$)/)
  const end = afterMatch ? at + phrase.length + afterMatch.index! + 1 : paragraph.length
  return [start, end]
}

/** Removes the sentence a phrase is in, tidying the spaces around it. */
export function removeSentence(paragraph: string, phrase: string): string {
  const range = sentenceAround(paragraph, phrase)
  if (!range) return paragraph
  return (paragraph.slice(0, range[0]) + paragraph.slice(range[1])).replace(/\s{2,}/g, " ").trim()
}

/** Replaces the sentence a phrase is in with another. */
export function replaceSentence(paragraph: string, phrase: string, sentence: string): string {
  const range = sentenceAround(paragraph, phrase)
  if (!range) return paragraph
  const before = paragraph.slice(0, range[0]).trimEnd()
  const after = paragraph.slice(range[1]).trimStart()
  return [before, sentence, after].filter(Boolean).join(" ")
}

/** "—" becomes a comma: "the tool — and the team" → "the tool, and the team". */
export function replaceDashes(text: string): string {
  return text.replace(/\s*—\s*/g, ", ")
}
