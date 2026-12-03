/**
 * The instructions behind Anvil's Claude Code commands. Shared by the MCP server
 * (/mcp__anvil__import_resume and friends) and the "Ask Claude" buttons in the
 * app, so both always ask Claude for the same thing.
 */

/** The resume-builder skill vendored in this repo (MIT, from github.com/dabydat/resume-builder-skill). */
export const SKILL = ".claude/skills/resume-builder";

export function importResumePrompt(): string {
  return [
    "Turn the resume I imported in Anvil into my profile.",
    "",
    "1. Read the imported text with get_resume_import. If there is none, tell me to upload a resume on the Master Resume page (or paste my resume here) and stop.",
    "2. Read my current profile with get_profile. It may be empty or partly filled in; keep anything I already entered unless the resume clearly has a newer version.",
    "3. Build the complete profile from the resume: contact details, headline, summary, skill groups, every position (title, company, location, dates, accomplishments as separate bullets, technologies), projects, education and spoken languages. Copy facts exactly; don't invent, embellish or 'improve' anything. Fix only obvious text-extraction problems (broken lines, stray characters), and write dates as month and year, with \"Present\" for a current role.",
    "4. Save it with update_profile, then call finish_resume_import.",
    "5. Run check_resume. Give me a short summary of what you imported, anything you couldn't read or weren't sure about, and how many checklist issues it found. Suggest /mcp__anvil__improve_resume to work on them.",
  ].join("\n")
}

/** @param application Application id, or the company name. */
export function tailorResumePrompt(application: string): string {
  return [
    `Tailor my resume for this Anvil application: ${application}.`,
    "",
    `Follow the resume-builder skill in this project: read ${SKILL}/SKILL.md, ${SKILL}/references/ats-and-keywords.md (Tailoring Strategy) and ${SKILL}/references/bullet-writing-guide.md first. Its .docx/.pdf steps don't apply here; Anvil stores the result.`,
    "",
    "1. Find the application with list_applications (match on id or company), then read it with get_application. If it has no job description, ask me to paste one and save it with update_application.",
    "2. Read my master resume with get_profile, and run match_job on the application to see my starting keyword score and which of the posting's keywords I'm missing.",
    "3. Extract the posting's requirements: required and preferred technologies, domain keywords, seniority signals (mentoring, architecture, cross-team work).",
    "4. Map each requirement to where my profile shows it. Where a skill I list isn't in any bullet, work it into the most relevant one, but only if the bullet's facts already support it.",
    "5. Reorder rather than rewrite: lead the skills with the most relevant group, put the most relevant bullets first in each role, use the posting's terminology where it truthfully describes what I did, and trim roles and projects that don't help. Adjust the headline to the role.",
    "6. Never add technologies, experience, employers, dates or numbers I don't have. If a strong bullet needs a metric I haven't given, ask me rather than guessing.",
    "7. Run check_resume on your draft (pass it as `resume`) and fix what it finds where the facts allow. Run match_job with the draft too. Never add a keyword just to raise the score.",
    "8. Show me what you changed and why, the keyword score before and after, and the posting's requirements my profile doesn't cover. Then save with save_tailored_resume.",
    "",
    "Save the result only with save_tailored_resume: it belongs to this application. Never change my master resume (no update_profile), not even its skills.",
  ].join("\n")
}

export function improveResumePrompt(): string {
  return [
    "Help me improve my Anvil master resume.",
    "",
    `Follow the resume-builder skill in this project: read ${SKILL}/SKILL.md and all four files in ${SKILL}/references/ first. Use its "Review my resume" and "Improve/optimize" flows. Its .docx/.pdf steps don't apply here; Anvil stores the result.`,
    "",
    "1. Read my profile with get_profile and run check_resume.",
    "2. Give me a short review: the 3-5 changes that would help most, then the checklist findings grouped by section.",
    "3. Before rewriting, ask me what you need and can't know, role by role: the industry or domain, what kind of data or users the system had, the scale (users, requests, records, team size), and results I can quantify. Ask a few questions at a time, starting with my most recent role.",
    "4. Rewrite the bullets with the XYZ formula (action verb + what + technical context + impact), using only what's in my profile or what I told you. Where I don't know a number, use honest scale words or leave it out; never make one up.",
    "5. Show me the before and after for each role and wait for my OK before saving.",
    "6. Save with update_profile, run check_resume again, and tell me what's left.",
  ].join("\n")
}
