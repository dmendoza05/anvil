// Shared by server and browser code (kept out of the .server modules on purpose).

export const SKILL_RATINGS = [1, 2, 3, 4, 5] as const;
export type SkillRating = (typeof SKILL_RATINGS)[number];

/** What each rating means, shown on the Skills page and given to agents. */
export const SKILL_RATING_LABELS: Record<SkillRating, string> = {
  1: "Beginner",
  2: "Familiar",
  3: "Proficient",
  4: "Advanced",
  5: "Expert",
};

export const MAX_SKILL_EXPLANATION = 2000;
