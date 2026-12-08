/**
 * A cover letter draft without AI: the user's answers and resume facts filled
 * into the cover-letter-generator skill's structure (hook, strongest match,
 * more value and gaps, closing with a call to action). What only the user can
 * write is left as [bracketed] placeholders, which the cover letter check flags,
 * so the editor shows what's left to do.
 *
 * Relative imports only: the MCP server may load this outside Vite.
 */
import type { Approach, CoverLetterAnswers, GeneratedLetter, LinePick } from "./cover-letter";
import { recipientParts } from "./cover-letter";
import type { Profile } from "./db/profile.server";

type Input = {
  profile: Profile;
  company: string;
  role: string;
  answers: CoverLetterAnswers;
  approach: Approach;
};

/** "Built a thing" -> "built a thing", but "QA analysis…" and "AWS migration…" stay as they are. */
function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

function sentence(text: string): string {
  const t = text.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** The role a bullet comes from, for "As a Senior Engineer at Acme, I…". */
function roleOf(profile: Profile, bullet: string): { title: string; company: string } | null {
  const e = profile.experience.find((x) => x.bullets.includes(bullet));
  return e ? { title: e.title, company: e.company } : null;
}

export function draftCoverLetter({ profile, company, role, answers, approach }: Input): GeneratedLetter {
  /**
   * A picked line in the letter: what happened behind it, in the user's words,
   * saying where it was. The bullet itself isn't pasted in (the reader has the
   * resume), so without what happened it's a placeholder.
   */
  const told = (pick: LinePick, what: string) => {
    const at = pick.bullet ? roleOf(profile, pick.bullet)?.company : null;
    if (!pick.happened) return `[${at ? `At ${at}: ` : ""}${what}]`;
    const text = pick.happened.trim().split(/\n+/).map(sentence).join(" ");
    if (!at || text.toLowerCase().includes(at.toLowerCase())) return text;
    // "I rebuilt…" takes the lead-in; a fragment is left for the user to finish.
    return /^(I|We)\b/.test(text) ? `At ${at}, ${lowerFirst(text)}` : `[At ${at}:] ${text}`;
  };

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
  } else {
    opening = `${why}${part}`;
  }

  // ---------- body 1: Direct Match, their need + your exact experience + the result ----------
  const body1 = answers.match
    ? told(answers.match, "what happened, and the result. Tie it to their top requirement.")
    : answers.proofStory
      ? sentence(answers.proofStory)
      : "[Your strongest experience for this role's top requirement, with a specific result.]";

  // ---------- body 2: Broader Value + Gap Handling ----------
  const extra = answers.extra
    ? told(answers.extra, "another skill this role needs, and what it let you do.")
    : answers.bringStory
      ? sentence(answers.bringStory)
      : "";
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
  const body2Parts = [extra, gaps, where].filter(Boolean);
  const body2 = body2Parts.length ? body2Parts.join(" ") : "[Another skill or result that fits the role.]";

  // ---------- closing: SKILL.md's closing lines ----------
  const closing = `I'm excited about the opportunity to bring my [specific skill] experience to ${company}'s [specific initiative or product]. I'd welcome the chance to discuss how my background in [key area] could contribute to your team's goals. Thank you for considering my application.`;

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
