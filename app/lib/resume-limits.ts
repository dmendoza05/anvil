// Shared by server and browser code (kept out of the .server modules on purpose).

/** The longest a single experience bullet can be. */
export const MAX_BULLET = 1000

/** The longest the private context on a bullet can be (see Experience.bulletNotes). */
export const MAX_BULLET_NOTE = 2000

/** The longest a role's highlighted skills heading can be ("Technologies"). */
/** A project's one-line description. Matches what a saved profile allows. */
export const MAX_PROJECT_DESCRIPTION = 2000

export const MAX_SKILLS_LABEL = 50

/** What a role's highlighted skills line is headed when it has no heading of its own. */
export const DEFAULT_SKILLS_LABEL = "Technologies"

/** The heading of a role's highlighted skills line on the resume: "Technologies". */
export const skillsLabel = (role: { skillsLabel?: string }) => role.skillsLabel?.trim() || DEFAULT_SKILLS_LABEL

/** How many sections of their own (Certifications, Volunteering...) a resume can have. */
export const MAX_CUSTOM_SECTIONS = 10

/** A custom section's heading, e.g. "Certifications". */
export const MAX_SECTION_TITLE = 50

/** Headings the resume already has: a custom section can't take one. */
export const BUILT_IN_SECTIONS = ["Summary", "Skills", "Work History", "Experience", "Projects", "Education"]

/** How many fields of their own (a label the user names, and its value) an entry or the contact details can have. */
export const MAX_CUSTOM_FIELDS = 10

/** A custom field's label, e.g. "Repository". */
export const MAX_CUSTOM_FIELD_LABEL = 50

/** A custom field's value, e.g. "github.com/you/project". */
export const MAX_CUSTOM_FIELD_VALUE = 500
