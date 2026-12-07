/** The parts of the resume whose changes the dashboard calendar shows. */
export const RESUME_ACTIVITY_SECTIONS = [
  "contact",
  "summary",
  "skills",
  "experience",
  "projects",
  "education",
  "languages",
  "custom",
] as const

export type ResumeActivitySection = (typeof RESUME_ACTIVITY_SECTIONS)[number]

/** Each section's name and the page that edits it. */
export const RESUME_ACTIVITY_PAGES: Record<ResumeActivitySection, { label: string; to: string }> = {
  contact: { label: "Contact details", to: "/resume" },
  summary: { label: "Summary", to: "/resume" },
  skills: { label: "Skills", to: "/skills" },
  experience: { label: "Work History", to: "/experience" },
  projects: { label: "Projects", to: "/projects" },
  education: { label: "Education", to: "/education" },
  languages: { label: "Languages", to: "/languages" },
  custom: { label: "Your own sections", to: "/resume" },
}
