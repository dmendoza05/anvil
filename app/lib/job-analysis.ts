import type { Profile } from "./db/profile.server"
import type { RatedSkillGroup } from "./db/skills.server"
import { extractKeywords, matchJob, type Keyword } from "./job-match"

/**
 * Reads a job posting the same way every time: what it requires and what's
 * optional, how many years and what level it asks for, how it's worked and
 * paid, phrases worth a second look, and how the user's profile fits. The
 * analyze_job_posting tool returns this; the job-description-analyzer skill
 * explains it to the user. No AI model is involved.
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */

export type Level = "intern" | "junior" | "mid" | "senior" | "staff" | "principal" | "manager" | "director" | "executive"

const LEVELS: [Level, RegExp][] = [
  ["executive", /\b(vp|vice president|chief|cto|cio|ceo|head of)\b/i],
  ["director", /\bdirector\b/i],
  ["principal", /\b(principal|distinguished|fellow)\b/i],
  ["staff", /\bstaff\b/i],
  ["manager", /\b(engineering manager|manager)\b/i],
  ["senior", /\b(senior|sr\.?|lead)\b/i],
  ["junior", /\b(junior|jr\.?|entry[- ]level|new grad|graduate|associate)\b/i],
  ["intern", /\b(intern|internship|co-?op)\b/i],
]

/** What the posting expects beyond keywords, and the words that show it. */
const SIGNALS: [string, RegExp][] = [
  ["mentoring", /\b(mentor\w*|coach\w*|grow (the|other) engineers)\b/i],
  ["architecture and technical direction", /\b(architect\w*|system design|technical (direction|strategy|vision)|design reviews?)\b/i],
  ["cross-team work", /\b(cross[- ]functional|cross[- ]team|stakeholders?|partner with)\b/i],
  ["people management", /\b(direct reports|hiring|performance reviews|manage (a|the) team)\b/i],
  ["on-call", /\bon[- ]call\b/i],
  ["customer-facing", /\b(customer[- ]facing|client[- ]facing|work(ing)? with customers)\b/i],
  ["travel", /\b(travel (up to|required)|\d+% travel)\b/i],
]

/** Phrases worth asking about in an interview. Not reasons on their own to skip a job. */
const RED_FLAGS: [RegExp, string][] = [
  [/\b(rock ?stars?|ninjas?|gurus?|unicorns?)\b/i, "Hype words for the hire often come with vague expectations. Ask what success looks like in the first 6 months."],
  [/\bwear (many|multiple|lots of) hats\b/i, "The role may cover several jobs. Ask which one comes first."],
  [/\b(work hard,? play hard|fast[- ]paced|hustle|whatever it takes)\b/i, "Can mean long hours. Ask about on-call, weekends and a typical week."],
  [/\b(we('re| are) (like )?a family|family (culture|atmosphere|environment))\b/i, "\"Family\" can mean blurred boundaries. Ask how they handle workload and time off."],
  [/\bunpaid\b/i, "Mentions unpaid work."],
  [/\b(self[- ]starter|minimal (supervision|guidance)|figure (it|things) out)\b/i, "May mean little onboarding or support. Ask who you'd report to and how new hires ramp up."],
  [/\b(competitive (salary|pay|compensation))\b/i, "Says \"competitive\" without a number. Ask for the range early."],
]

const WORK_MODES: ["remote" | "hybrid" | "on-site", RegExp][] = [
  ["hybrid", /\bhybrid\b/i],
  ["remote", /\b(fully remote|remote[- ]first|100% remote|remote)\b/i],
  ["on-site", /\b(on[- ]?site|in[- ]office|in office|in person)\b/i],
]

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

/** "Mar 2021", "March 2021", "2021" or "Present", as months since year 0; null if unreadable. */
function monthIndex(date: string | undefined, today: Date): number | null {
  if (!date) return null
  if (/^(present|current|now)$/i.test(date.trim())) return today.getFullYear() * 12 + today.getMonth()
  const year = date.match(/\b(19|20)\d{2}\b/)?.[0]
  if (!year) return null
  const month = MONTHS.findIndex((m) => date.toLowerCase().includes(m))
  return Number(year) * 12 + (month === -1 ? 0 : month)
}

/** Years of experience the profile shows: the months covered by its roles, overlaps counted once. */
export function yearsOfExperience(profile: Profile, today = new Date()): number | null {
  const spans = (profile.experience ?? [])
    .map((e) => [monthIndex(e.start, today), monthIndex(e.end ?? "Present", today)] as const)
    .filter((s): s is readonly [number, number] => s[0] !== null && s[1] !== null && s[1] >= s[0])
    .sort((a, b) => a[0] - b[0])
  if (spans.length === 0) return null
  let months = 0
  let [start, end] = spans[0]
  for (const [s, e] of spans.slice(1)) {
    if (s <= end) end = Math.max(end, e)
    else {
      months += end - start
      ;[start, end] = [s, e]
    }
  }
  months += end - start
  return Math.round((months / 12) * 10) / 10
}

/** The most years of experience the posting asks for ("5+ years", "3-5 years of"), or null. */
function yearsRequired(jobDescription: string): number | null {
  let most: number | null = null
  for (const m of jobDescription.matchAll(/\b(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*)?\+?\s*years?\b/gi)) {
    const min = Number(m[1])
    if (min > 0 && min <= 30) most = Math.max(most ?? 0, min)
  }
  return most
}

function salary(jobDescription: string): string | null {
  return (
    jobDescription.match(
      /(?:[$€£]|USD|EUR|GBP)\s?\d[\d,.]*\s?[kK]?(?:\s*(?:-|–|to)\s*(?:[$€£]|USD|EUR|GBP)?\s?\d[\d,.]*\s?[kK]?)?(?:\s*(?:\/|per)\s*(?:year|yr|hour|hr|annum))?/,
    )?.[0] ?? null
  )
}

export type JobAnalysis = {
  requirements: { required: Keyword[]; preferred: Keyword[] }
  years: { required: number | null; profile: number | null; gap: number | null }
  level: { posting: Level | null; signals: string[] }
  workMode: ("remote" | "hybrid" | "on-site")[]
  salary: string | null
  redFlags: { phrase: string; note: string }[]
  fit: {
    score: number | null
    band: "strong" | "good" | "fair" | "low" | null
    /** Required keywords the profile doesn't have anywhere. */
    missingRequired: string[]
    /** Required keywords the profile has only in its Skills list, not in any role or project. */
    skillsOnly: string[]
    /** Required keywords the user has but rated 1-2 on the Skills page. */
    lowRated: { skill: string; rating: number }[]
  }
}

export function analyzeJob(
  profile: Profile,
  role: string,
  jobDescription: string,
  ratings: RatedSkillGroup[],
  today = new Date(),
): JobAnalysis {
  const keywords = extractKeywords(jobDescription, profile)
  const match = matchJob(profile, jobDescription)
  const required = new Set(keywords.filter((k) => k.importance === "required").map((k) => k.term))

  const rating = new Map(ratings.flatMap((g) => g.items).map((s) => [s.name.toLowerCase(), s.rating]))
  const lowRated = [...required].flatMap((term) => {
    const r = rating.get(term.toLowerCase())
    return r != null && r <= 2 ? [{ skill: term, rating: r }] : []
  })

  const yearsAsked = yearsRequired(jobDescription)
  const yearsHave = yearsOfExperience(profile, today)
  const text = `${role}\n${jobDescription}`

  return {
    requirements: {
      required: keywords.filter((k) => k.importance === "required"),
      preferred: keywords.filter((k) => k.importance === "preferred"),
    },
    years: {
      required: yearsAsked,
      profile: yearsHave,
      gap: yearsAsked !== null && yearsHave !== null ? Math.round((yearsAsked - yearsHave) * 10) / 10 : null,
    },
    level: {
      // The title says it best; the body only when the title doesn't.
      posting: LEVELS.find(([, re]) => re.test(role))?.[0] ?? LEVELS.find(([, re]) => re.test(jobDescription))?.[0] ?? null,
      signals: SIGNALS.filter(([, re]) => re.test(text)).map(([name]) => name),
    },
    workMode: WORK_MODES.filter(([, re]) => re.test(text)).map(([mode]) => mode),
    salary: salary(jobDescription),
    redFlags: RED_FLAGS.flatMap(([re, note]) => {
      const phrase = jobDescription.match(re)?.[0]
      // "Competitive salary" is only a flag when no number follows it.
      if (phrase && /competitive/i.test(phrase) && salary(jobDescription)) return []
      return phrase ? [{ phrase, note }] : []
    }),
    fit: {
      score: match?.score ?? null,
      band: match?.band ?? null,
      missingRequired: (match?.missing ?? []).filter((k) => k.importance === "required").map((k) => k.term),
      skillsOnly: (match?.matched ?? []).filter((k) => k.skillsOnly && k.importance === "required").map((k) => k.term),
      lowRated,
    },
  }
}
