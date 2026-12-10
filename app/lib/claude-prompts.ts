/**
 * The instructions behind Anvil's Claude Code commands. Shared by the MCP server
 * (/mcp__anvil__import_resume and friends) and the "Ask Claude" buttons in the
 * app, so both always ask Claude for the same thing.
 */

/** The resume-builder skill vendored in this repo (MIT, from github.com/dabydat/resume-builder-skill). */
export const SKILL = ".claude/skills/resume-builder";

/**
 * What an agent does when a bullet needs a number the user hasn't given, per
 * Settings → General → Estimated numbers. Off (the default): ask, or leave it out.
 */
export function numbersRule(estimates: boolean, voice: "me" | "the user" = "me"): string {
  const user = voice === "me"
    ? { I: "I", me: "me", my: "my", haveNot: "I haven't" }
    : { I: "the user", me: "them", my: "their", haveNot: "the user hasn't" }
  return estimates
    ? `Where ${user.haveNot} given a number a bullet needs, you may estimate one, but only from facts in ${user.my} profile or what ${user.I} said (team size, users, frequency, duration), conservatively, as a round or approximate figure ("~30%", "10+"). List every number you estimated and what you based it on, so ${user.I} can check it. Never estimate employers, titles, dates or technologies.`
    : `Never make up a number ${user.haveNot} given you: ask ${user.me} for it, or use honest scale words or leave it out.`
}

/** The cover-letter-generator skill vendored in this repo (MIT, from github.com/Paramchoudhary/ResumeSkills). */
export const COVER_LETTER_SKILL = ".claude/skills/cover-letter-generator";

export function importResumePrompt(): string {
  return [
    "Turn the resume I imported in Anvil into my profile.",
    "",
    "1. Read the imported text with get_resume_import. If there is none, tell me to upload a resume on the Resume page (or paste my resume here) and stop.",
    "2. Read my current profile with get_profile. It may be empty or partly filled in; keep anything I already entered unless the resume clearly has a newer version.",
    "3. Build the complete profile from the resume: contact details, headline, summary, skill groups, every position (title, company, location, dates, accomplishments as separate bullets, technologies), projects, education, and spoken languages as a \"Languages\" section in customSections (one entry per language, its level as the subtitle). Copy facts exactly; don't invent, embellish or 'improve' anything. Fix only obvious text-extraction problems (broken lines, stray characters), and write dates as month and year, with \"Present\" for a current position.",
    "4. Save it with update_profile, then call finish_resume_import.",
    "5. Run check_resume. Give me a short summary of what you imported, anything you couldn't read or weren't sure about, and how many checklist issues it found. Suggest /mcp__anvil__improve_resume to work on them.",
  ].join("\n")
}

/** @param application Application id, or the company name. */
export function tailorResumePrompt(application: string, estimates = false): string {
  return [
    `Tailor my resume for this Anvil application: ${application}.`,
    "",
    `Follow the resume-builder skill in this project: read ${SKILL}/SKILL.md, ${SKILL}/references/ats-and-keywords.md (Tailoring Strategy) and ${SKILL}/references/bullet-writing-guide.md first. Its .docx/.pdf steps don't apply here; Anvil stores the result.`,
    "",
    "1. Find the application with list_applications (match on id or company), then read it with get_application. The posting is in its jobDescription, responsibilities, location, workType, mustHaves and niceToHaves fields; if they're all empty, ask me to paste one and save it with update_application.",
    "2. Read my resume with get_profile and my skill ratings and explanations with get_skills, and run match_job on the application to see my starting keyword score and which of the posting's keywords I'm missing.",
    "3. Extract the posting's requirements: required and preferred technologies, domain keywords, seniority signals (mentoring, architecture, cross-team work).",
    "4. Map each requirement to where my profile shows it. Where a skill I list isn't in any bullet, work it into the most relevant one, but only if the bullet's facts already support it. My skill explanations and the context on my bullets (bulletNotes in get_profile) count as facts from me: use them to find and word that support.",
    "5. Build the Skills section from my skill list (get_skills), the list I keep on Anvil's Skills page. Pick the groups and skills this job needs and lead with the most relevant group; among the skills the posting asks for, put the ones I rated highest first, and leave out ones I rated 1-2 unless the posting requires them. You may reword a skill to the posting's term when it's the same thing (\"Postgres\" as \"PostgreSQL\"), or make it more specific when my context backs it up (\"AWS (S3, Lambda)\"). Add a skill that isn't on my list only when my experience or context clearly shows it, and tell me which ones you added.",
    "6. Reorder rather than rewrite: put the most relevant bullets first in each position, use the posting's terminology where it truthfully describes what I did, and trim positions and projects that don't help. Adjust the headline to the role.",
    `7. Never add experience, employers or dates I don't have, or technologies my profile and skill context don't show. ${numbersRule(estimates)}`,
    "8. Run check_resume on your draft (pass it as `resume`) and fix what it finds where the facts allow. Run match_job with the draft too. Never add a keyword just to raise the score.",
    "9. Show me what you changed and why, any numbers you estimated, the keyword score before and after, and the posting's requirements my profile doesn't cover. Then save with save_tailored_resume.",
    "",
    "Save the result only with save_tailored_resume: it belongs to this application. Never change my resume (no update_profile) or my skill list: skills you add or reword go in this tailored resume only.",
  ].join("\n")
}

/** @param application Application id, or the company name. */
export function writeCoverLetterPrompt(application: string): string {
  return [
    `Write a cover letter for this Anvil application: ${application}.`,
    "",
    `Read SKILL.md, references/humanizer.md and SOURCE.md in ${COVER_LETTER_SKILL}. SKILL.md decides how the letter is built and written. Below is only what it can't know: where Anvil keeps things, and where Anvil differs from it.`,
    "",
    "STEPS",
    "1. Find the application with list_applications (match on id or company). Read it (get_application), my answers and About you (get_cover_letter), my resume (get_profile; bulletNotes are my context on its lines) and my skills (get_skills). If there's no job description, ask me for it and save it with update_application.",
    "2. If I haven't said why this job (no foundVia, foundStory or roleParts), ask me. Ask about other missing answers only if the letter needs them.",
    "3. Before writing, decide for each body paragraph the one thing it should convince this company of, tied to their requirements. Then use only the details that prove it. Leave the rest for the interview: using every detail I gave is a failure, not thoroughness.",
    "4. Write by SKILL.md, then polish with humanizer.md in embedded mode, matching my writingSample. Polishing adds no facts and doesn't bring back details you cut.",
    "5. Run check_cover_letter with the applicationId, fix what it reports, then go through SKILL.md's Quality Checklist.",
    "6. Save with save_cover_letter, with the approach you chose. Plain text paragraphs separated by blank lines, from the greeting to my name: no Markdown. Anvil adds contact details and the date.",
    "7. Tell me in two or three short sentences the approach you chose and anything you left out. Don't repeat check_cover_letter's findings: the editor shows them.",
    "",
    "WHERE MY ANSWERS GO",
    "- Opening: referral, foundVia, foundStory, roleParts, roleWhy.",
    "- Body 1: need (their requirement; if null, the posting's primary one) and match (my story of meeting it).",
    "- Body 2: extra (what my resume doesn't say), gaps, gapsHow, onsite.",
    "- Closing: roleParts and my stories.",
    "- drawOn: the roles, projects, education, skills and other entries I picked from my resume. Take supporting facts from these first. Use only what helps; don't list them all. If null, choose yourself.",
    "- baseLetter (from get_cover_letter): what I wrote once for any job. stories (my achievements: what I did, where, and the result) backs body 1 when match is empty: use the one whose id is baseStory, or if that's null, the one that fits the posting best. When extra is empty, a second one may back body 2. Adapt them to this posting; what I answered for this job wins.",
    "- Greeting: recipient (\"Name, Title\").",
    "- Voice: writingSample. If it introduces me, its facts may also shape the opening hook, in your own words, never copied. Follow every trait in voice (my style, as I confirmed it). polish says how far to lift the sample's style: sample (stay close: my rhythm, contractions and everyday words), polished (my style tidied up: full sentences, no slang) or professional (my word choices in a standard business tone). Never use avoidWords.",
    "- Older letters may hold proofStory, proofDetail, bring, bringStory, voiceSample or story: treat them as my words.",
    "",
    "WHERE ANVIL DIFFERS FROM SKILL.md",
    "- Pick any of SKILL.md's hooks that you have real facts for.",
    "- In the opening, show what I've done for their need before what I want from the job. A referral still comes first.",
    "- My answers are rough notes, not finished sentences. Never change what a fact means, but write them fresh: lead with the strongest point, cut what repeats or doesn't help my case, and don't reuse my phrasing. Take the voice from my writingSample.",
    "- My stories carry the body paragraphs. The reader has my resume, so use it only to support them (title, employer, one number). With no story, make one short resume point and don't pad.",
    "- SKILL.md's closing example is a model, not wording to copy.",
    "- Skip the Markdown output format, alternative openings and talking points.",
    "- You can't browse. Company facts come from the posting and my answers.",
    "",
    "ALWAYS",
    "- Use only facts from my profile, tailored resume, skills, base letter and answers. Never invent experience, employers, numbers, moments or company research.",
    "- Don't invent how I'm closing a gap.",
    "- Save only with save_cover_letter. Never change my profile, my skills or the application's details.",
  ].join("\n")
}

/** A fix the user asked for in the letter editor: one paragraph, one issue, maybe their answer. */
export type ParagraphRevision = {
  /** Counted from 0 after the greeting. */
  paragraph: number;
  /** What the check said, in English. */
  issue: string;
  /** The phrase it's about. */
  excerpt: string | null;
  /** The user's answer to the note's question. */
  answer: string | null;
};

/** @param application Application id. */
export function reviseCoverLetterParagraphPrompt(application: string, r: ParagraphRevision): string {
  const quote = (text: string) => text.replace(/\s+/g, " ").trim();
  return [
    `Rewrite one paragraph of the cover letter for Anvil application ${application}: paragraph ${r.paragraph}, counted from 0 after the greeting.`,
    "",
    `What to fix: ${quote(r.issue)}`,
    ...(r.excerpt ? [`The phrase: "${quote(r.excerpt)}"`] : []),
    r.answer
      ? `What I said about it (my words: facts and directions you can use): "${quote(r.answer)}"`
      : "I didn't add anything: fix it with what my answers and resume already have.",
    "",
    `1. Read the letter, my answers and About you with get_cover_letter, the posting with get_application, my resume with get_profile, and ${COVER_LETTER_SKILL}/SKILL.md with its reference humanizer.md.`,
    "2. Rewrite only that paragraph so the problem is gone, working in what I said. Keep every part SKILL.md's template gives that paragraph (opening, body 1, body 2 or closing) and its sentence count, then polish the wording with humanizer.md (reword only, add no details), with my About you writingSample as the writing sample, its voice traits and polish level, and leave out my avoidWords. Don't copy my resume's or the posting's wording: keep any result in your own words, and tell what happened or what it means to me. Use only facts from my resume, my answers and what I said here.",
    "3. Run check_cover_letter on the whole letter with your paragraph in place, with the applicationId, and fix what it flags in your paragraph.",
    "4. Save it with revise_cover_letter_paragraph. Don't change the other paragraphs or anything else.",
    "",
    "Your final message is one short sentence saying what you changed.",
  ].join("\n");
}

/** @param application Application id. */
export function suggestCoverLetterHintsPrompt(application: string): string {
  return [
    `Suggest answers for the cover-letter questionnaire of Anvil application ${application}. The user picks from these chips, then writes the rest in their own words; the letter is written later, from their answers.`,
    "",
    "1. Read the application with get_application (the job description, and the tailored resume if there is one), my master resume with get_profile, and the current suggestions with get_cover_letter_hints. Anvil made the current ones from the posting's sections without AI: improve on them.",
    "2. Duties: up to 8 parts of the job from the posting, most central first, each a short phrase from the applicant's side, as someone would say it (\"Building the LIMS scientists use every day\", not \"Maintain and develop user interfaces and components of an internal LIMS\"). Leave out boilerplate (\"other duties as assigned\").",
    "3. Gaps: up to 8 requirements the posting asks for that my resume doesn't show, required ones first, each short (\"Python with Django or Flask\"). Group alternatives the posting groups. Leave out anything my resume shows, even under another name.",
    "4. Use only facts from the posting and my resume. Save it all with save_cover_letter_hints. Don't write the letter, and don't save anything else.",
    "",
    "Your final message is one short sentence saying what you suggested.",
  ].join("\n")
}

export function improveResumePrompt(estimates = false): string {
  return [
    "Help me improve my Anvil resume.",
    "",
    `Follow the resume-builder skill in this project: read ${SKILL}/SKILL.md and all four files in ${SKILL}/references/ first. Use its "Review my resume" and "Improve/optimize" flows. Its .docx/.pdf steps don't apply here; Anvil stores the result.`,
    "",
    "1. Read my profile with get_profile and run check_resume.",
    "2. Give me a short review: the 3-5 changes that would help most, then the checklist findings grouped by section.",
    "3. Before rewriting, ask me what you need and can't know, position by position: the industry or domain, what kind of data or users the system had, the scale (users, requests, records, team size), and results I can quantify. Ask a few questions at a time, starting with my most recent position.",
    `4. Rewrite the bullets with the XYZ formula (action verb + what + technical context + impact), using only what's in my profile (including the context on my bullets, bulletNotes) or what I told you. ${numbersRule(estimates)}`,
    "5. Show me the before and after for each position and wait for my OK before saving.",
    "6. Save with update_profile, run check_resume again, and tell me what's left.",
    "",
    "Leave my skill list as it is (send the skills back exactly as get_profile returned them): I manage it on Anvil's Skills page. Suggest changes to it instead, and make them only if I ask.",
  ].join("\n")
}

/**
 * Asks Claude to help write one bullet of a role the user is editing on the
 * Experience page. Claude only suggests: the user pastes the one they pick
 * into the form, which still has their other unsaved changes.
 *
 * @param role The role as the form has it now: "Senior Engineer at Acme".
 * @param draft What the user has written so far ("" for none).
 * @param others The role's other bullets, for context and to avoid repeating them.
 * @param estimates Whether the user lets agents estimate numbers (Settings).
 */
export function writeBulletPrompt(
  role: string,
  draft: string,
  others: string[],
  estimates = false,
  context = "",
  /** What Anvil's resume check flags in the draft. */
  flagged: string[] = [],
): string {
  return [
    `Help me write a bullet for my ${role} position on my Anvil resume.`,
    "",
    draft
      ? `Here's my draft:\n\n"${draft}"`
      : "I haven't written it yet. Ask me what I did that's worth a bullet.",
    ...(context ? ["", `My context on it (facts from me, not for the resume itself):\n\n"${context}"`] : []),
    ...(flagged.length > 0 ? ["", "Anvil's resume check flags this in it; fix these:", ...flagged.map((m) => `- ${m}`)] : []),
    ...(others.length > 0 ? ["", "The position's other bullets, so we don't repeat them:", ...others.map((b) => `- ${b}`)] : []),
    "",
    `Follow ${SKILL}/references/bullet-writing-guide.md: action verb + what + technical context + impact. Read my profile with get_profile and my skill context with get_skills for facts about this position.`,
    `Use only those facts and what I tell you. Ask me for anything you need (the domain, the scale, a result I can quantify). ${numbersRule(estimates)}`,
    "Give me 2-3 options. Don't save anything: I'm editing this position in Anvil and will paste the one I pick.",
  ].join("\n")
}

/**
 * Asks Claude to help write a project's one-line description, from the
 * Projects page. Like writeBulletPrompt, Claude only suggests: the user pastes
 * the one they pick.
 *
 * @param project The project's name.
 * @param draft Its description so far ("" for none).
 * @param technologies What it's built with, for context.
 * @param estimates Whether the user lets agents estimate numbers (Settings).
 */
export function writeProjectDescriptionPrompt(
  project: string,
  draft: string,
  technologies: string[],
  estimates = false,
): string {
  return [
    `Help me write the one-line description of my ${project} project on my Anvil resume.`,
    "",
    draft ? `Here's what I have:\n\n"${draft}"` : "I haven't written it yet. Ask me what the project is and what I built.",
    ...(technologies.length > 0 ? ["", `It's built with: ${technologies.join(", ")}.`] : []),
    "",
    "Keep it to one line (a single sentence, about 20 words at most): what the project is, who it's for, and what I built. No bullet points.",
    `Read my profile with get_profile and my skill context with get_skills for facts about it. Use only those facts and what I tell you. ${numbersRule(estimates)}`,
    "Give me 2-3 options. Don't save anything: I'll paste the one I pick into Anvil.",
  ].join("\n")
}
