/**
 * The looks a resume can print in. The conventional ones are a single column of
 * real text, so applicant tracking systems read them all the same way: only type,
 * spacing and color change. The stylized ones lay the resume out in columns,
 * which some systems read out of order (atsFriendly: false). The preview
 * (resume-preview.tsx) and the PDF (resume-pdf.tsx) each draw every template.
 */
export const RESUME_TEMPLATES = ["classic", "modern", "compact", "serif", "sidebar", "columns"] as const
export type ResumeTemplate = (typeof RESUME_TEMPLATES)[number]

export const DEFAULT_RESUME_TEMPLATE: ResumeTemplate = "classic"

export const RESUME_TEMPLATE_INFO: Record<
  ResumeTemplate,
  {
    label: string
    description: string
    /** False for layouts some applicant tracking systems misread (columns): the Style tab warns about them. */
    atsFriendly: boolean
    /**
     * single: one column. sidebar: a shaded left column (name, contacts, skills, education) beside
     * the rest. columns: a header across the top, then the rest in a wide and a narrow column.
     */
    layout: "single" | "sidebar" | "columns"
  }
> = {
  classic: {
    label: "Classic",
    description: "Centered name, uppercase headings over a thin rule. Plain and safe for any job.",
    atsFriendly: true,
    layout: "single",
  },
  modern: {
    label: "Modern",
    description: "Left-aligned, with an accent color on the name and headings and a little more white space.",
    atsFriendly: true,
    layout: "single",
  },
  compact: {
    label: "Compact",
    description: "Smaller type and tighter spacing, to fit a long history on fewer pages.",
    atsFriendly: true,
    layout: "single",
  },
  serif: {
    label: "Serif",
    description: "Times-style type, centered: a traditional look for law, finance and academia.",
    atsFriendly: true,
    layout: "single",
  },
  sidebar: {
    label: "Sidebar",
    description: "A shaded column down the left with your name, contacts, skills and education; your experience beside it.",
    atsFriendly: false,
    layout: "sidebar",
  },
  columns: {
    label: "Columns",
    description: "A bold header across the top, then your experience in a wide column and skills and education in a narrow one.",
    atsFriendly: false,
    layout: "columns",
  },
}

/** Why the column templates carry a warning, for the Style tab. */
export const ATS_COLUMNS_WARNING =
  "Columns can trip up applicant tracking systems: some read across the page line by line, mixing your sections, or skip the side column. Use this look for resumes you hand to a person (networking, a referral, an interview); for online applications, pick a single-column template."

export function isResumeTemplate(value: unknown): value is ResumeTemplate {
  return RESUME_TEMPLATES.includes(value as ResumeTemplate)
}
