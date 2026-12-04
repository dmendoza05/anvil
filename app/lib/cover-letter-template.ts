/**
 * A cover letter draft without AI: the user's answers and resume facts filled
 * into the cover-letter-generator skill's structure (hook, strongest match,
 * more value and gaps, closing with a call to action). What only the user can
 * write is left as [bracketed] placeholders, which the cover letter check flags,
 * so the editor shows what's left to do.
 *
 * Relative imports only: the MCP server may load this outside Vite.
 */
import type { AboutYou, Approach, CoverLetterAnswers, GeneratedLetter } from "./cover-letter";
import { BRING_KINDS, proofBullets, recipientParts, WHY_NOW_REASONS } from "./cover-letter";
import type { Profile } from "./db/profile.server";

type Input = {
  profile: Profile;
  company: string;
  role: string;
  answers: CoverLetterAnswers;
  aboutYou: AboutYou | null;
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

/** What the template says for each "what you bring" chip, when the user didn't add their own words. */
const BRING_LINES: Record<(typeof BRING_KINDS)[number], string> = {
  "past-field": "[What your past job or field taught you that helps here.]",
  "side-project": "[The side project or hobby, and what it shows about how you work.]",
  people: "[How you work with people, with one example.]",
  "hard-lesson": "[Something you learned the hard way, and how it changed your work.]",
};

export function draftCoverLetter({ profile, company, role, answers, aboutYou, approach }: Input): GeneratedLetter {
  const conversational = aboutYou?.voice.formality === "conversational";
  const bullets = proofBullets(answers);
  const [first, ...more] = bullets.slice(0, 2);

  // ---------- opening: the hook the approach calls for, then the role ----------
  // Answers are often fragments ("Their open-source tools"), so they get a lead-in.
  const why = answers.foundStory
    ? `What draws me to ${company}: ${lowerFirst(sentence(answers.foundStory))}`
    : `[What draws you to ${company}, and why it matters to you.]`;
  const part = answers.roleParts[0]
    ? ` What interests me most in this role: ${lowerFirst(answers.roleParts[0].replace(/[.…]+$/, ""))}.${
        answers.roleWhy ? ` ${sentence(answers.roleWhy)}` : ""
      }`
    : "";
  const firstRole = first ? roleOf(profile, first) : null;
  const achievement = first
    ? `${firstRole ? `As ${firstRole.title} at ${firstRole.company}, I` : "I"} ${lowerFirst(sentence(first))}`
    : "[Your most impressive result that fits this role.]";

  let opening: string;
  if (answers.referral) {
    const [name] = answers.referral.split(",");
    opening = `${name.trim()} suggested I reach out about the ${role} role at ${company}. ${why}${part}`;
  } else if (approach.opening === "achievement") {
    opening = `${achievement} I'd like to bring that to ${company} as your next ${role}. ${why}${part}`;
  } else {
    opening = `${why}${part}`;
  }

  // ---------- body 1: the strongest match, and the story behind it ----------
  const body1Bullets = approach.opening === "achievement" && !answers.referral ? more : [first, ...more].filter(Boolean);
  const matches = body1Bullets
    .map((b, i) => {
      const r = roleOf(profile, b);
      const sameEmployer = i > 0 && r && roleOf(profile, body1Bullets[i - 1])?.company === r.company;
      const lead = sameEmployer ? "There, I also" : r ? `At ${r.company}, I` : "I also";
      return `${lead} ${lowerFirst(sentence(b))}`;
    })
    .join(" ");
  const story = [answers.proofStory, answers.proofDetail].filter(Boolean).map((t) => sentence(t!)).join(" ");
  const body1 =
    [matches, story || (bullets.length || answers.proof.length ? "[The story behind it: what happened, and a detail only you'd know.]" : "")]
      .filter(Boolean)
      .join(" ") || "[Your strongest experience for this role's top requirement, with a specific result.]";

  // ---------- body 2: what you bring, gaps, where, why now ----------
  const bring = answers.bring.length
    ? answers.bringStory
      ? sentence(answers.bringStory)
      : answers.bring
          .slice(0, 2)
          .map((b) => ("careerChange" in b ? `[${b.careerChange}: what it taught you that others miss.]` : BRING_LINES[b.kind]))
          .join(" ")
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
  const reasons = (aboutYou?.whyNow ?? []).map((r) => WHY_NOW_REASONS[r].toLowerCase());
  const whyNow = reasons.length
    ? `Right now I'm looking for ${reasons.join(" and ")}${aboutYou?.whyNowNote ? `: ${lowerFirst(sentence(aboutYou.whyNowNote))}` : "."}`
    : aboutYou?.whyNowNote
      ? sentence(aboutYou.whyNowNote)
      : "";
  const body2Parts = [bring, gaps, where, whyNow].filter(Boolean);
  const body2 = body2Parts.length ? body2Parts.join(" ") : "[Another skill or result that fits the role.]";

  // ---------- closing: a clear next step ----------
  const closing = conversational
    ? `I'd love to talk about what I could help ${company} build.`
    : `I'd be glad to talk about where I could help ${company} first, starting with [the team or project you'd join].`;

  const { name } = recipientParts(answers.recipient);
  const greeting = name ? `Dear ${name},` : "Dear Hiring Manager,";
  const signOff = `${conversational ? "Best regards," : "Sincerely,"}\n${profile.name}`;

  return {
    letter: [greeting, opening, body1, body2, closing, signOff].join("\n\n"),
    approach,
    alternatives: [],
    talkingPoints: bullets.slice(0, 3),
  };
}
