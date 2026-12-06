// Shared by server and browser code (kept out of the .server modules on purpose).

/** The longest a single experience bullet can be. */
export const MAX_BULLET = 1000

/** The longest a role's highlighted skills heading can be ("Technologies"). */
export const MAX_SKILLS_LABEL = 50

/** What a role's highlighted skills line is headed when it has no heading of its own. */
export const DEFAULT_SKILLS_LABEL = "Technologies"

/** The heading of a role's highlighted skills line on the resume: "Technologies". */
export const skillsLabel = (role: { skillsLabel?: string }) => role.skillsLabel?.trim() || DEFAULT_SKILLS_LABEL
