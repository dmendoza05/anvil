import { sentenceRange, sentences } from "~/lib/cover-letter-template-check"
import { useT } from "~/lib/i18n"

/** A part of the letter, editable in place: it reads as the page until hovered or focused. */
export const PAGE_FIELD =
  "-mx-1 h-auto min-h-0 rounded-md border-transparent bg-transparent px-1 py-0.5 text-[13px] leading-[1.6] shadow-none text-neutral-900 hover:bg-neutral-100 focus-visible:bg-neutral-50 md:text-[13px] dark:bg-transparent dark:hover:bg-neutral-100"

type Part = "opening" | "match" | "body" | "extra" | "closing"

/** Which part each paragraph is, by position: only for the template's 3 or 4 paragraphs. */
const LAYOUTS: Record<number, Part[]> = {
  3: ["opening", "body", "closing"],
  4: ["opening", "match", "extra", "closing"],
}

/**
 * Under the paragraph being edited: its job in the cover-letter-generator
 * skill's template, and its length.
 * Screen only (never exported), in the page's colors in both themes.
 */
export function ParagraphGuide({
  id,
  index,
  count,
  paragraph,
}: {
  id: string
  /** The paragraph's position, from 0, and how many the letter has. */
  index: number
  count: number
  paragraph: string
}) {
  const t = useT()
  const part = LAYOUTS[count]?.[index]
  if (!part) return null

  const [min, max] = sentenceRange(index, count)
  const label = part === "body" ? t("coverLetter.guide.body") : t(`coverLetter.outline.parts.${part}`)

  return (
    // Focusable, so clicking it keeps it open (see the editor's onBlur).
    <div
      id={id}
      role="group"
      aria-label={label}
      tabIndex={-1}
      className="mx-1 mt-1 flex flex-col gap-1 rounded-[10px] border border-[#b8dccb] bg-[#eef6f2] px-3 py-2.5 text-xs leading-snug outline-none"
    >
      <p className="text-neutral-600">
        <span className="font-semibold text-[#0d5c43]">{label}</span> ·{" "}
        {t("coverLetter.guide.length", { min, max, count: sentences(paragraph).length })}
      </p>
      <p>{t(`coverLetter.guide.text.${part}`)}</p>
    </div>
  )
}
