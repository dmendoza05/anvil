/**
 * A cover letter draft without AI: the user's answers and resume facts filled
 * into the cover-letter-generator skill's structure (hook, strongest match,
 * more value and gaps, closing with a call to action). What only the user can
 * write is left as [bracketed] placeholders, which the cover letter check flags,
 * so the editor shows what's left to do.
 *
 * Relative imports only: the MCP server may load this outside Vite.
 */
import type { Approach, CoverLetterAnswers, GeneratedLetter, JobBaseLetter } from "./cover-letter";
import { pickedStory, recipientParts, secondStory, storyForLetter } from "./cover-letter";
import type { Profile } from "./db/profile.server";

type Input = {
  profile: Profile;
  company: string;
  role: string;
  answers: CoverLetterAnswers;
  approach: Approach;
  /** Fills what this job's answers leave blank, with its blanks already filled. */
  base?: JobBaseLetter | null;
  /** How the user has used each skill, from the Skills page, by lowercase name. */
  skillNotes?: Record<string, { explanation: string | null }>;
};

/** "Built a thing" -> "built a thing", but "QA analysis…" and "AWS migration…" stay as they are. */
function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

function sentence(text: string): string {
  const t = text.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/**
 * Fills the [blanks] that stand as whole sentences, in order: `fills[i]` replaces the i-th (a null
 * leaves it). A blank inside a sentence would need rewording around it, so it's left alone.
 */
export function fillSentenceBlanks(text: string, fills: (string | null)[]): string {
  let i = 0;
  return text.replace(/\[[^\]\n]{1,80}\]\.?/g, (blank, at: number) => {
    const fill = fills[i++];
    const before = text.slice(0, at);
    const after = text.slice(at + blank.length);
    const standalone = /(^|[.!?]["”]?\s+)$/.test(before) && /^(\s*$|\s+["“[A-Z])/.test(after);
    return fill && standalone ? sentence(fill) : blank;
  });
}

export function draftCoverLetter({ profile, company, role, answers, approach, base, skillNotes = {} }: Input): GeneratedLetter {
  /** The user's story as sentences. */
  const told = (story: string) => story.trim().split(/\n+/).map(sentence).join(" ");

  // ---------- opening: the hook the approach calls for, then the role ----------
  // Answers are often fragments ("Their open-source tools"), so they get a lead-in.
  const why = answers.foundStory
    ? `How I came across ${company}: ${lowerFirst(sentence(answers.foundStory))}`
    : `[What draws you to ${company}, and why it matters to you.]`;
  const part = answers.roleParts[0]
    ? ` What interests me most in this role: ${lowerFirst(answers.roleParts[0].replace(/[.…]+$/, ""))}.${
        answers.roleWhy ? ` ${sentence(answers.roleWhy)}` : ""
      }`
    : "";

  let opening: string;
  if (answers.referral) {
    const [name] = answers.referral.split(",");
    opening = `${name.trim()} suggested I reach out about the ${role} role at ${company}. ${why}${part}`;
  } else if (approach.opening === "achievement") {
    // An achievement body 1 doesn't use: only the user knows which.
    opening = `[Your most impressive result that fits this role, other than the one in the next paragraph.] I'd like to bring that to ${company} as your next ${role}. ${why}${part}`;
  } else if (approach.opening === "problem-solver" && answers.roleParts[0]) {
    const need = lowerFirst(answers.roleParts[0].replace(/[.…]+$/, ""));
    opening = `${company}'s ${role} role calls for this: ${need}. [How you've handled that, with one result the next paragraph doesn't use.]${
      answers.roleWhy ? ` ${sentence(answers.roleWhy)}` : ""
    }`;
  } else {
    opening = `${why}${part}`;
  }
  // The base letter's opening, in the user's words: this job's answers fill its sentence-sized
  // [blanks] in the template's order (the hook, then why this role). Blanks inside a sentence,
  // and ones with no answer, stay for the user to fill in the editor.
  if (base?.frame.opening) {
    const referral = answers.referral
      ? `${answers.referral.split(",")[0].trim()} suggested I reach out about the ${role} role at ${company}. `
      : "";
    opening = referral + fillSentenceBlanks(base.frame.opening, [answers.foundStory ? why : null, part.trim() || null]);
  }

  const role1 = answers.drawOn?.roles[0];
  const project = answers.drawOn?.projects[0];
  const skills = answers.drawOn?.skills.slice(0, 2).join(" and ");

  const baseStory = storyForLetter(pickedStory(base, answers.baseStory));
  // SKILL.md's recent graduate: lead with the degree, then school work that meets their need.
  const graduateLine = () => {
    const school = profile.education?.[0];
    const degree = school?.degree ? `${school.degree} from ${school.institution}` : (school?.institution ?? "[your degree and school]");
    return `I recently graduated with a ${degree}. [A class project, internship or part-time job where you met their top requirement: what you did and what came of it.]`;
  };

  // ---------- body 1: Direct Match, their need + your exact experience + the result ----------
  const body1 = answers.match
    ? told(answers.match)
    : answers.proofStory
      ? sentence(answers.proofStory)
      : baseStory
        ? baseStory
        : approach.scenario === "recent-graduate"
          ? graduateLine()
          : `[A time ${role1 ? `as ${role1.replace(" · ", " at ")} ` : ""}you met their top requirement: the problem, what you did and what changed.]`;

  // ---------- body 2: Broader Value + Gap Handling ----------
  const extra = answers.extra
    ? told(answers.extra)
    : answers.bringStory
      ? sentence(answers.bringStory)
      : (storyForLetter(secondStory(base, answers.baseStory, answers.secondBaseStory)) ?? base?.frame.extra ?? "");
  const gaps = answers.gaps.length
    ? answers.gapsHow
      ? `On ${answers.gaps.slice(0, 2).join(" and ")}: ${lowerFirst(sentence(answers.gapsHow))}`
      : `${answers.gaps.slice(0, 2).join(" and ")} ${answers.gaps.length > 1 || /,| and | or /.test(answers.gaps[0]) ? "are" : "is"} newer to me, but [the related experience that transfers].`
    : "";
  const where =
    answers.onsite === "local"
      ? "I'm local, so working on site is easy for me."
      : answers.onsite === "relocate"
        ? "I'm ready to relocate for the role."
        : "";
  // Nothing else for body 2: how they've used a picked skill, in their words from the Skills page.
  const usedSkill = answers.drawOn?.skills
    .map((s) => skillNotes[s.toLowerCase()]?.explanation)
    .find((e): e is string => Boolean(e?.trim()));
  const body2Parts = [extra || (usedSkill ? sentence(usedSkill) : ""), gaps, where].filter(Boolean);
  const body2 = body2Parts.length ? body2Parts.join(" ") : `[Something they should know that your resume doesn't say${project ? `, such as from ${project}` : ""}.]`;

  // ---------- closing: SKILL.md's closing lines ----------
  const closing = base?.frame.closing ?? `I'm excited about the opportunity to bring my ${skills || "[specific skill]"} experience to ${company}'s [specific initiative or product]. I'd welcome the chance to discuss how my background in [key area] could contribute to your team's goals. Thank you for considering my application.`;

  const { name } = recipientParts(answers.recipient);
  const greeting = name ? `Dear ${name},` : "Dear Hiring Manager,";
  const signOff = `Sincerely,\n${profile.name}`;

  return {
    letter: [greeting, opening, body1, body2, closing, signOff].join("\n\n"),
    approach,
    alternatives: [],
    talkingPoints: [],
  };
}
