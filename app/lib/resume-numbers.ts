import type { Profile } from "./db/profile.server"

/**
 * The code behind Anvil's rule on numbers (Settings → General → Estimated
 * numbers), so agents can't talk their way around it:
 * - findBulletsMissingNumbers: the bullets with no number, and what to ask the
 *   user to find one.
 * - undeclaredNumbers: the numbers a resume about to be saved has that none of
 *   the user's own data has. The save tools refuse them unless the agent says
 *   where each one came from.
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */

// ---------- numbers in text ----------

/**
 * The numbers in a text, normalized: "1,200" → "1200", "~30%" → "30", "$2.5M" → "2.5".
 * Digits right after a letter are part of a name, not a number (S3, EC2, OAuth2, K8s, ES2015).
 */
export function numbersIn(text: string | undefined): string[] {
  if (!text) return []
  const out: string[] = []
  for (const match of text.matchAll(/(?<![\p{L}\d.,])\d{1,3}(?:,\d{3})+(?:\.\d+)?|(?<![\p{L}\d.,])\d+(?:\.\d+)?/gu)) {
    out.push(normalize(match[0]))
  }
  return out
}

function normalize(value: string): string {
  const n = Number(value.replace(/,/g, ""))
  return Number.isFinite(n) ? String(n) : value
}

/** The parts of a resume where an agent writes numbers in: headline, summary, bullets, project and custom entry descriptions. */
function writtenText(resume: Profile): { where: string; text: string }[] {
  return [
    { where: "Headline", text: resume.headline ?? "" },
    { where: "Summary", text: resume.summary ?? "" },
    ...(resume.experience ?? []).flatMap((role) =>
      role.bullets.map((text, i) => ({ where: `Work History · ${role.title}, ${role.company} · bullet ${i + 1}`, text })),
    ),
    ...(resume.projects ?? []).map((p) => ({ where: `Projects · ${p.name}`, text: p.description ?? "" })),
    ...(resume.customSections ?? []).flatMap((s) =>
      s.entries.map((e) => ({ where: `${s.title} · ${e.title}`, text: e.description ?? "" })),
    ),
  ]
}

/** Every text field of a profile, for collecting the numbers the user has given. */
function allText(profile: Profile): string {
  return [
    profile.headline,
    profile.summary,
    ...(profile.skills ?? []).flatMap((g) => [g.label, ...g.items]),
    ...(profile.experience ?? []).flatMap((e) => [e.title, e.company, e.location, e.start, e.end, ...e.bullets, ...(e.bulletNotes ?? []), ...(e.technologies ?? [])]),
    ...(profile.projects ?? []).flatMap((p) => [p.name, p.description, ...(p.technologies ?? [])]),
    ...(profile.education ?? []).flatMap((e) => [e.institution, e.degree, e.date, e.gpa, e.honors, e.minor, ...(e.coursework ?? [])]),
    ...(profile.customSections ?? []).flatMap((s) => [s.title, ...s.entries.flatMap((e) => [e.title, e.subtitle, e.date, e.description, e.location, ...(e.technologies ?? [])])]),
    // The custom fields the user named and filled in, on the contact details and every entry.
    ...[
      profile,
      ...(profile.experience ?? []),
      ...(profile.projects ?? []),
      ...(profile.education ?? []),
      ...(profile.customSections ?? []).flatMap((s) => s.entries),
    ].flatMap((entry) => (entry.customFields ?? []).flatMap((f) => [f.label, f.value])),
  ]
    .filter(Boolean)
    .join("\n")
}

/** A number the agent says came from somewhere other than the user's saved data. */
export type DeclaredNumber = {
  value: string
  /** user: the user said it in this conversation. computed: arithmetic on the user's facts. estimate: a guess. */
  source: "user" | "computed" | "estimate"
  /** The user's words, the calculation, or what the estimate is based on. */
  basis: string
}

export type UndeclaredNumber = { value: string; where: string; text: string }

/**
 * The numbers in `resume` that aren't in any of `sources` (the profile,
 * skill explanations, an imported resume's text) and that the agent didn't
 * declare. Empty means the resume may be saved.
 */
export function undeclaredNumbers(resume: Profile, sources: (Profile | string | null | undefined)[], declared: DeclaredNumber[]): UndeclaredNumber[] {
  const known = new Set(sources.flatMap((s) => numbersIn(typeof s === "string" ? s : s ? allText(s) : "")))
  for (const d of declared) for (const n of numbersIn(d.value)) known.add(n)
  const out: UndeclaredNumber[] = []
  for (const { where, text } of writtenText(resume)) {
    for (const value of new Set(numbersIn(text))) {
      if (!known.has(value)) out.push({ value, where, text: text.length > 90 ? `${text.slice(0, 89)}…` : text })
    }
  }
  return out
}

// ---------- bullets without a number ----------

/** What to ask, by what the bullet says the user did. First match wins; the default asks about scale. */
const QUESTIONS: [RegExp, string[]][] = [
  [
    /\b(led|managed|mentored|supervised|coached|hired|onboarded|trained|directed|ran)\b/i,
    ["How many people did you lead, mentor or train?", "What did the team deliver, and how did it change while you led it (output, retention, promotions)?"],
  ],
  [
    /\b(reduced|cut|lowered|decreased|saved|eliminated|minimized)\b/i,
    ["What was it before, and what was it after (time, cost, errors, incidents)?", "Over what period, and for how many users or systems?"],
  ],
  [
    /\b(improved|increased|grew|boosted|raised|accelerated|optimized|sped|scaled)\b/i,
    ["What was the measure before and after (a %, a time, a count)?", "How many users, requests or records did it affect?"],
  ],
  [
    /\b(automated|streamlined|simplified|consolidated|standardized)\b/i,
    ["How many hours (per week or month) did it save, and for how many people?", "How many manual steps, tickets or deploys did it replace?"],
  ],
  [
    /\b(migrated|moved|upgraded|refactored|rewrote|modernized|replatformed)\b/i,
    ["How much did you migrate (services, records, lines of code, repositories)?", "Was there downtime? What got faster, cheaper or safer afterwards?"],
  ],
  [
    /\b(sold|closed|negotiated|acquired|won|generated)\b/i,
    ["How much revenue or how many deals or accounts?", "How did it compare with the quota, target or team average?"],
  ],
  [
    /\b(built|developed|designed|created|launched|shipped|implemented|delivered|introduced|architected|wrote)\b/i,
    ["How many people used it (users, customers, teams, requests per day)?", "What did it make possible, or what changed after it shipped (a %, a time, money)?"],
  ],
]

const DEFAULT_QUESTIONS = ["How many, how often or how big (people, users, requests, records, money)?", "What changed because of it, and by how much?"]

export type BulletWithoutNumber = {
  where: string
  /** Index in `experience` and in that role's `bullets`, to find it in the profile. */
  role: number
  bullet: number
  text: string
  questions: string[]
}

/** The bullets with no digit in them, with the questions most likely to uncover a number. */
export function findBulletsMissingNumbers(resume: Profile): BulletWithoutNumber[] {
  return (resume.experience ?? []).flatMap((role, r) =>
    role.bullets.flatMap((text, b) => {
      if (/\d/.test(text)) return []
      const questions = QUESTIONS.find(([re]) => re.test(text))?.[1] ?? DEFAULT_QUESTIONS
      return [{ where: `Work History · ${role.title}, ${role.company} · bullet ${b + 1}`, role: r, bullet: b, text, questions }]
    }),
  )
}
