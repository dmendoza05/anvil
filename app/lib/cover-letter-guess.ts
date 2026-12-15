/**
 * A quick guess at a cover letter's approach (industry tone, company stage,
 * scenario, opening hook) from the posting and the user's answers, without AI.
 * The template letter uses it when no agent is available; an agent makes its
 * own call from the same inputs, and the user can switch the opening in the
 * editor afterwards.
 *
 * Relative imports only: the MCP server may load this outside Vite.
 */
import type { Approach, CoverLetterAnswers } from "./cover-letter";
import type { Profile } from "./db/profile.server";

const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0;

const INDUSTRY_SIGNALS: [Approach["industry"], RegExp][] = [
  ["tech", /\b(software|engineer(ing)?|developer|full[- ]stack|front[- ]?end|back[- ]?end|devops|api|cloud|data scien\w*|machine learning|saas)\b/gi],
  ["creative", /\b(marketing|brand(ing)?|campaigns?|content|creative|copywrit\w*|social media|seo|growth marketing)\b/gi],
  ["finance", /\b(finance|financial|bank(ing)?|investment|consult(ing|ant)|audit|accounting|portfolio|risk management|cpa|cfa)\b/gi],
];

const STARTUP = /\b(start-?ups?|seed|series [a-d]|early[- ]stage|fast[- ]paced|scrappy|founding (team|engineer)|wear many hats)\b/gi;
const ENTERPRISE = /\b(fortune \d+|enterprise|global leader|publicly traded|established in|\d{1,3},\d{3}\+? (employees|people)|worldwide offices|industry leader)\b/gi;

/**
 * @param matchScore The resume's keyword match (0-100), or null when the
 *   posting has no keywords Anvil knows (usually not a software role).
 */
/** Months back from `now` to a resume date ("May 2026", "Expected May 2027", "2025"); negative ahead. */
function monthsAgo(date: string, now: Date): number | null {
  const m = date.match(/(?:([A-Za-z]{3})[a-z]*\.?\s+)?(\d{4})/);
  if (!m) return null;
  const month = m[1] ? "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[1].toLowerCase()) / 3 : 5;
  if (month < 0) return null;
  return (now.getFullYear() - Number(m[2])) * 12 + now.getMonth() - month;
}

/**
 * A recent graduate: the latest education finished in the last 12 months (or still expected), and
 * no more than one role on the resume (an internship or part-time job, say).
 */
export function isRecentGraduate(resume: Profile | null | undefined, now = new Date()): boolean {
  if (!resume || (resume.experience ?? []).length > 1) return false;
  return (resume.education ?? []).some((e) => {
    if (!e.date) return false;
    if (/expected/i.test(e.date)) return true;
    const ago = monthsAgo(e.date, now);
    return ago !== null && ago <= 12;
  });
}

export function guessApproach(
  jobDescription: string,
  answers: CoverLetterAnswers,
  matchScore: number | null,
  resume?: Profile | null,
): Approach {
  const [industry, hits] = INDUSTRY_SIGNALS.map(([kind, re]) => [kind, count(jobDescription, re)] as const).sort(
    (a, b) => b[1] - a[1],
  )[0];

  const startup = count(jobDescription, STARTUP);
  const enterprise = count(jobDescription, ENTERPRISE);

  const guess: Approach = {
    industry: hits >= 2 ? industry : matchScore !== null ? "tech" : "other",
    stage: startup > enterprise ? "startup" : enterprise > startup ? "enterprise" : null,
    // Career change and overqualified need judgment the agent (or the user) makes.
    scenario: isRecentGraduate(resume)
      ? "recent-graduate"
      : matchScore !== null && matchScore < 40
        ? "underqualified"
        : "standard",
    // The first that applies. Finding the posting is no link to the company, and
    // nothing asks for a view on their market, so never "industry-insight".
    opening: answers.referral
      ? "mutual-connection"
      : answers.foundVia !== "posting" && (answers.foundVia || answers.foundStory)
        ? "company-knowledge"
        : answers.roleParts.length && answers.match
          ? "problem-solver"
          : "achievement",
  };
  return guess;
}
