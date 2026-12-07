import type { Profile } from "~/lib/db/profile.server"

/**
 * Automated parts of the resume-builder skill's delivery checklist
 * (.claude/skills/resume-builder). Each rule cites the guide it comes from.
 * It can't judge writing quality; it catches the mechanical mistakes so
 * people (and Claude) can focus on content.
 */

export type Severity = "fix" | "suggestion"

export type Finding = {
  rule: string
  severity: Severity
  /** Human-readable location, e.g. "Work History · Staff Engineer, Acme · bullet 2". */
  where: string
  message: string
  /** The text the finding is about, shortened. */
  excerpt?: string
  /** For an Experience finding: the role's place in the list, and the bullet's place in the role when it's about one. */
  role?: number
  bullet?: number
}

// ---------- word lists (from references/bullet-writing-guide.md) ----------

const WEAK_OPENERS: [RegExp, string][] = [
  [/^responsible for\b/i, "Developed, Led or Managed"],
  [/^helped\b/i, "Collaborated on, Co-developed or Contributed to"],
  [/^worked on\b/i, "Developed, Built or Implemented"],
  [/^assisted\b/i, "Supported, Enabled or Facilitated"],
  [/^handled\b/i, "Managed, Processed or Resolved"],
  [/^participated in\b/i, "Contributed to or Co-led"],
  [/^was involved in\b/i, "a verb for what you actually did"],
  [/^tasked with\b/i, "a verb for what you actually did"],
]

const SUPERFLUOUS_VERBS = [
  "amplified", "conceptualized", "crafted", "elevated", "employed", "engaged", "engineered",
  "enhanced", "ensured", "fostered", "headed", "honed", "innovated", "mastered", "orchestrated",
  "perfected", "pioneered", "revolutionized", "spearheaded", "transformed", "leveraged",
  "utilized", "synergized",
]

const FILLER = ["successfully", "various", "etc", "excellent", "innovative", "strategically", "passionate", "synergy", "independently"]

const SPELLED_NUMBERS =
  /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|million|percent)\b/i

// ---------- helpers ----------

const short = (text: string, max = 70) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)
const firstWord = (text: string) => text.trim().split(/\s+/)[0]?.replace(/[^\p{L}-]/gu, "").toLowerCase() ?? ""

function checkBullet(bullet: string, where: string, at: Pick<Finding, "role" | "bullet">, out: Finding[]) {
  const text = bullet.trim()
  const excerpt = short(text)
  const add = (rule: string, severity: Severity, message: string) => out.push({ rule, severity, where, message, excerpt, ...at })

  const weak = WEAK_OPENERS.find(([re]) => re.test(text))
  if (weak) add("weak-verb", "fix", `Starts with a weak phrase. Lead with what you did instead: ${weak[1]}.`)

  const verb = firstWord(text)
  if (SUPERFLUOUS_VERBS.includes(verb)) {
    add("superfluous-verb", "suggestion", `"${verb}" reads as filler. A plainer verb (Built, Led, Reduced, Designed) is clearer.`)
  } else if (/\b(leverag|utiliz)(e|ed|es|ing)\b/i.test(text)) {
    add("superfluous-verb", "suggestion", `Say "used" instead of "leverage" or "utilize".`)
  }
  if (/ing$/.test(verb) && verb.length > 5) {
    add("verb-tense", "suggestion", `Start with a past-tense verb (Built, Led, Designed), not "${verb}".`)
  }
  // "I" as a word, but not the I in "I/O"
  if (/(?<![\/-])\bI\b(?![\/-])|\b(me|my|we|our)\b/.test(text) || /^(we|my|our)\b/i.test(text)) {
    add("pronoun", "fix", "Drop personal pronouns (I, me, my, we, our).")
  }
  if (/[^.]\.$/.test(text)) add("trailing-period", "fix", "Bullets aren't sentences: remove the period at the end.")
  if (SPELLED_NUMBERS.test(text)) add("digits", "fix", "Write numbers as digits (8, 30%), not words.")
  const filler = FILLER.find((w) => new RegExp(`\\b${w}\\b`, "i").test(text))
  if (filler) add("filler", "suggestion", `"${filler}" adds no information. Cut it or be specific.`)
  if (!/\d/.test(text)) {
    add("no-metric", "suggestion", "No number here. Add scale, a result or a team size if you have one (users, %, requests, people).")
  }
  if (text.length > 220) add("too-long", "suggestion", "Over 2 lines. Split it into two bullets or tighten it.")
}

function checkDates(start: string | undefined, end: string | undefined, where: string, role: number, out: Finding[]) {
  const add = (message: string, excerpt?: string) => out.push({ rule: "dates", severity: "fix", where, message, excerpt, role })
  for (const date of [start, end]) {
    if (!date) continue
    if (/^(current|now|ongoing|today)$/i.test(date)) add(`Use "Present" for a current position, not "${date}".`)
    else if (/^\d{1,2}\/\d{2,4}$/.test(date)) add(`Use a month name ("Sept 2013"), not "${date}".`)
    else if (/'\d{2}\b/.test(date)) add(`Write the full year (2023), not "${date}".`)
    else if (/\b(spring|summer|fall|autumn|winter)\b/i.test(date)) add(`Use a month, not a season: "${date}".`)
    else if (/\b(\d{1,2}(st|nd|rd|th)?,)\s*\d{4}/i.test(date)) add(`Leave out the day: "${date}".`)
  }
  if (start && /\d{4}\s*(-|to)\s*\w/.test(start)) add(`Put the end date in its own field (with an en dash between them on the resume).`, start)
}

// ---------- main ----------

export function checkResume(profile: Profile): Finding[] {
  const out: Finding[] = []
  const experience = profile.experience ?? []

  // Contact details (references/format-and-structure.md, "Contact Information Format")
  if (!profile.email) {
    out.push({ rule: "contact", severity: "fix", where: "Basics", message: "Add an email address: recruiters reach out by email first." })
  } else if (/@(aol|hotmail|yahoo)\./i.test(profile.email)) {
    out.push({
      rule: "contact",
      severity: "suggestion",
      where: "Basics",
      message: "Some recruiters read AOL, Hotmail and Yahoo addresses as dated. A Gmail or Outlook address avoids that.",
      excerpt: profile.email,
    })
  }
  for (const [label, value] of [["Website", profile.website], ["LinkedIn", profile.linkedin], ["GitHub", profile.github]] as const) {
    if (value && /^(https?:\/\/)|(^www\.)/i.test(value)) {
      out.push({
        rule: "url-format",
        severity: "suggestion",
        where: "Basics",
        message: `Write the ${label} link without "https://" or "www." (e.g. ${value.replace(/^https?:\/\//i, "").replace(/^www\./i, "")}).`,
        excerpt: value,
      })
    }
  }

  // Skills (references/common-mistakes.md, "Technology Listing Mistakes")
  if ((profile.skills ?? []).length === 0) {
    out.push({ rule: "skills", severity: "fix", where: "Skills", message: "Add your skills: for tech roles they're the first thing recruiters scan." })
  }
  for (const group of profile.skills ?? []) {
    for (const item of group.items) {
      if (/microsoft office|\bms office\b|\bemail\b|\binternet\b/i.test(item)) {
        out.push({ rule: "obvious-skill", severity: "suggestion", where: `Skills · ${group.label}`, message: `"${item}" is assumed. Remove it to make room for real strengths.` })
      }
    }
  }

  // Experience
  if (experience.length === 0) {
    out.push({ rule: "experience", severity: "fix", where: "Work History", message: "Add at least one position." })
  }
  experience.forEach((role, i) => {
    const where = `Work History · ${role.title}, ${role.company}`
    if (role.bullets.length === 0) {
      out.push({ rule: "bullets", severity: "fix", where, message: "Add what you accomplished in this position (aim for 3–7 bullets).", role: i })
    } else if (i === 0 && role.bullets.length < 3) {
      out.push({ rule: "bullets", severity: "suggestion", where, message: "Your most recent position usually gets 5–7 bullets.", role: i })
    } else if (role.bullets.length > 8) {
      out.push({ rule: "bullets", severity: "suggestion", where, message: `${role.bullets.length} bullets is a lot. Keep the 5–7 most relevant.`, role: i })
    }
    role.bullets.forEach((b, j) => checkBullet(b, `${where} · bullet ${j + 1}`, { role: i, bullet: j }, out))
    checkDates(role.start, role.end, where, i, out)
    if (!role.technologies?.length) {
      out.push({ rule: "technologies", severity: "suggestion", where, message: "List the technologies you used in this position (the \"Technologies:\" line).", role: i })
    }
    const verbs = role.bullets.map(firstWord).filter(Boolean)
    const repeated = [...new Set(verbs.filter((v, k) => verbs.indexOf(v) !== k))]
    if (repeated.length) {
      out.push({ rule: "repeated-verb", severity: "suggestion", where, message: `Several bullets start with "${repeated.join('", "')}". Vary the verbs.`, role: i })
    }
  })

  // Projects (references/common-mistakes.md, "Project Section Mistakes")
  // Hidden projects don't print, so they aren't checked.
  for (const project of profile.projectsSection ? [] : (profile.projects ?? [])) {
    if (!project.technologies?.length) {
      out.push({ rule: "technologies", severity: "suggestion", where: `Projects · ${project.name}`, message: "Mention the technologies the project uses." })
    }
  }

  // Education (references/format-and-structure.md, "Section Order")
  if (!(profile.education ?? []).length) {
    out.push({ rule: "education", severity: "suggestion", where: "Education", message: "Add your education. For experienced engineers it goes last, but it's still expected." })
  }

  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "fix" ? -1 : 1))
}

/** How many issues (to fix) and recommendations (suggestions) a check found. */
export type FindingCounts = { issues: number; recommendations: number }

/** The page that edits each part of the resume a finding's `where` starts with. */
const SECTION_PAGES: Record<string, string> = {
  Basics: "/resume",
  Skills: "/skills",
  "Work History": "/experience",
  Projects: "/projects",
  Education: "/education",
}

/** Findings counted by the page where they're fixed, e.g. { "/experience": { issues: 1, recommendations: 4 } }. */
export function countFindingsByPage(findings: Finding[]): Record<string, FindingCounts> {
  const counts: Record<string, FindingCounts> = {}
  for (const finding of findings) {
    const page = SECTION_PAGES[finding.where.split(" · ")[0]] ?? "/resume"
    counts[page] ??= { issues: 0, recommendations: 0 }
    if (finding.severity === "fix") counts[page].issues++
    else counts[page].recommendations++
  }
  return counts
}
