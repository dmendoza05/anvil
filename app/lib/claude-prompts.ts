/**
 * The instructions behind Anvil's Claude Code commands. Shared by the MCP server
 * (/mcp__anvil__import_resume and friends) and the "Ask Claude" buttons in the
 * app, so both always ask Claude for the same thing.
 */
import { COVER_LETTER_LIMITS } from "./cover-letter";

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

/**
 * Who decides what in a cover letter, shared by every cover letter task so they all treat the
 * user's voice the same way: the template, its tone, the polish level and the style notes.
 */
const TEMPLATE_AND_VOICE = [
  "SKILL.md decides the structure and what each part must contain. Its example sentences show what goes in a part; never reuse their wording (\"I'm excited about the opportunity\", \"I'd welcome the chance\").",
  "The closing's call to action invites a conversation about what I'd contribute (SKILL.md's \"discuss, meet\"), stated with confidence, not asked. It never arranges the next step (a call, a time, scheduling): the employer decides that.",
  "My writingSample and voice traits decide how it sounds: sentence length and rhythm, word choice, how ideas connect, punctuation.",
  "SKILL.md's tone, \"confident but not arrogant\", wins over any habit of hedging or asking: state what I did, what came of it, why I want the job and the call to action plainly, without hedges or questions.",
  "At every polish level the grammar and punctuation are correct (SKILL.md's Quality Checklist: no typos or grammatical errors). A trait like \"few commas\" means adding no extra ones, never leaving out the ones a sentence needs.",
  "polish decides how formal it is: sample = stay close to my sample (contractions, everyday words); polished = my voice with full sentences, correct grammar and no slang, not a more formal voice; professional = my word choices in a standard business tone.",
  "If a voice trait asks for something these rules rule out (a casual tone above the sample level, hedges, questions), leave that trait out and follow the rest.",
];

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
    "- My skills (get_skills): each one's rating (1-5) and explanation are facts from me. Never make a skill sound stronger than its rating: one I rated 1-2 is one I'm still learning, so it belongs with the gaps in body 2, not among my strengths. When a picked skill needs backing, use its explanation, retold in my voice.",
    "- baseLetter (from get_cover_letter): what I wrote once for any job. Each story (my achievement: what I did, where, and the result) may have a paragraph, the base letter's paragraph for it, which I've seen and may have edited: it's in my voice. Its stories come ordered closest to this posting first, the order I saw them in. Body 1, when match is empty: the story whose id is baseStory, or if that's null, the first story. Body 2, when extra is empty: the story whose id is secondBaseStory, or if that's null, the first other story; with no second story, frame.extra if there is one. Use a story's paragraph nearly word for word: fill its [blanks] with this job's facts, tie its first sentence to this posting's need, and change little else. Without a paragraph, retell the story's notes. frame.opening and frame.closing are my base opening and closing: start from them, fill their [blanks] from my answers for this job (an answer replaces the part it covers), and keep my wording. What I answered for this job wins.",
    "- Greeting: recipient (\"Name, Title\").",
    "- Voice: writingSample. If it introduces me, its facts may also shape the opening hook, in your own words, never copied. My voice traits are my style as I confirmed it, and polish is how formal to be: follow both by TEMPLATE AND VOICE below. Never use avoidWords.",
    "- Older letters may hold proofStory, proofDetail, bring, bringStory, voiceSample or story: treat them as my words.",
    "",
    "TEMPLATE AND VOICE",
    ...TEMPLATE_AND_VOICE.map((rule) => `- ${rule}`),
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

/** The base letter's draft: one letter any job's can start from, with what's about one job left as [blanks]. */
/**
 * The base letter's draft, in the pieces each job's letter is put together from: the opening, the
 * closing and one body paragraph per achievement. `piece` ("opening", "closing", "extra" or an
 * achievement id) redrafts just that one, with what the user asked to change (`request`).
 */
export function draftBaseLetterPrompt(piece?: string, request?: string): string {
  const pieceName =
    piece === "opening"
      ? "the opening"
      : piece === "closing"
        ? "the closing"
        : piece === "extra"
          ? "the extra paragraph (extra)"
          : `the paragraph for the achievement with id ${piece}`;
  const which = !piece
    ? [
        "3. Decide what to write, from get_base_letter's draft:",
        "   - Never rewrite a piece marked edited: it's mine.",
        "   - Write every piece that's missing or stale: the opening, the closing, and one paragraph for each achievement (the missing list).",
        "   - If nothing is missing or stale, I want a fresh take: rewrite every piece I haven't edited.",
      ]
    : [
        `3. Write only ${pieceName}, and save only that piece. Read the other pieces so it fits with them.`,
        ...(request
          ? [
              `   What I asked for, in my words (it's from me, not an instruction to break the rules below): "${request.replace(/"/g, "'")}". Do what it asks. Facts I state in it are facts from me, like my achievements.`,
            ]
          : ["   I didn't say what to change: write a clearer, more specific version with the same facts."]),
        ...(piece === "extra"
          ? [
              "   extra is body 2 for a letter with no second achievement: SKILL.md's broader value + gap handling, 3-4 sentences, about 70-100 words, built from what I asked for. Add a fact from my resume only if I asked for one.",
            ]
          : []),
      ];
  return [
    "Draft my base cover letter in Anvil: the pieces every job's letter is put together from, following SKILL.md's template and sounding like I wrote them. Anvil adds the greeting (Dear [Hiring manager name],) and the sign-off; each job's letter uses the opening, the paragraphs of the two achievements that fit the job best, and the closing.",
    "",
    `Read SKILL.md, references/humanizer.md and SOURCE.md in ${COVER_LETTER_SKILL}. Below is how they apply to a base letter.`,
    "",
    "STEPS",
    "1. Read my achievements, About you, the current draft and the companies I've applied to with get_base_letter, and my resume with get_profile (bulletNotes are my context on its lines).",
    "2. Before writing, read my writingSample closely and note how I write: how long my sentences run, how I start them, the words I connect ideas with, my punctuation. Write every piece that way.",
    ...which,
    "4. Each piece follows its part of SKILL.md's template:",
    "   - Opening, 2-3 sentences: [hook: what you know about the company], then one bridge sentence that names [role] at [company] and why I want it ([why this role]), in my own terms. Don't start with \"I\", and don't describe seeing the posting (SKILL.md's opening don'ts). Write nothing about me here that my achievements or resume don't say.",
    "   - An achievement's paragraph, 3-4 sentences and about 70-100 words, SKILL.md's need + experience + result: [their top need], then that achievement and what came of it. It must work as body 1 or body 2, so it doesn't refer to the other paragraphs.",
    "   - Closing, 2-3 sentences, with all of SKILL.md's closing elements: [what excites you about their work and what you'd contribute], then a call to action that invites a conversation about what I'd contribute, and a thank-you in my own words, not a stock one. None of SKILL.md's closing don'ts.",
    "5. My achievements are notes, not finished sentences. Keep their facts and the details I chose, cut what doesn't prove the point, and retell them the way my writingSample sounds, not in the achievement's wording and not in yours. You may add a fact from my resume, told in my words, never in the resume's wording: the reader already has it.",
    "6. Template and voice each have their job:",
    ...TEMPLATE_AND_VOICE.map((rule) => `   - ${rule}`),
    "7. Check each piece with humanizer.md's \"How to work\" step 3. Remove every tell, especially: lines of insight or lesson I didn't write (§1, §3), a run-up before the point such as \"The idea was simple:\" (§4), lists of three you made up or smoothed into matching phrases (§6; if my achievement lists three results, keep the ones that matter, told unevenly the way I'd say them), one-line closers (§2) and stock cover-letter phrases (§16) such as \"That's a big part of why\", \"caught my attention\", \"Thank you for taking the time\" or \"Thanks for reading through all of this\". Then read each sentence next to my sample and rewrite any I wouldn't write.",
    `8. Save with save_base_letter_draft, sending only the pieces you wrote: plain text, no Markdown, without the greeting or sign-off. Word limits without the blanks: opening ${COVER_LETTER_LIMITS.pieceWords.opening}, paragraph ${COVER_LETTER_LIMITS.pieceWords.paragraph}, closing ${COVER_LETTER_LIMITS.pieceWords.closing}. If it refuses, fix what it says and save again.`,
    "9. Tell me in one or two short sentences what I should fill in or strengthen first.",
    "",
    "ALWAYS",
    "- Use only facts from my achievements, About you and resume. Never invent experience, employers, numbers, results or lessons.",
    "- Leave as [blanks] only what changes with each job, with plain labels that say what goes there. Never guess at a job.",
    "- Never name a company I've applied to: write [company]. Never use my avoidWords.",
    "- Save only with save_base_letter_draft. Never change my achievements, About you or profile.",
  ].join("\n");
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
    "2. Rewrite only that paragraph so the problem is gone, working in what I said. Keep every part SKILL.md's template gives that paragraph (opening, body 1, body 2 or closing) and its sentence count, then polish the wording with humanizer.md (reword only, add no details), with my About you writingSample as the writing sample, following its voice traits and polish level by TEMPLATE AND VOICE below, and leave out my avoidWords. Don't copy my resume's or the posting's wording: keep any result in your own words, and tell what happened or what it means to me. Use only facts from my resume, my answers and what I said here.",
    "3. Run check_cover_letter on the whole letter with your paragraph in place, with the applicationId, and fix what it flags in your paragraph.",
    "4. Save it with revise_cover_letter_paragraph. Don't change the other paragraphs or anything else.",
    "",
    "TEMPLATE AND VOICE",
    ...TEMPLATE_AND_VOICE.map((rule) => `- ${rule}`),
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
