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
import { WHY_NOW_REASONS } from "./cover-letter";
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

export function draftCoverLetter({ profile, company, role, answers, aboutYou, approach }: Input): GeneratedLetter {
  const conversational = aboutYou?.voice.formality === "conversational";
  const [first, ...more] = answers.strengths;

  // ---------- opening: the hook the approach calls for, then the role ----------
  // Answers are often fragments ("Their open-source tools"), so they get a lead-in.
  const why = answers.whyCompany
    ? `What draws me to ${company}: ${lowerFirst(sentence(answers.whyCompany))}`
    : `[What draws you to ${company}.]`;
  const product = answers.usesProduct ? ` ${sentence(answers.usesProduct)}` : "";
  const firstRole = first ? roleOf(profile, first) : null;
  const achievement = first
    ? `${firstRole ? `As ${firstRole.title} at ${firstRole.company}, I` : "I"} ${lowerFirst(sentence(first))}`
    : "[Your most impressive result that fits this role.]";

  let opening: string;
  if (answers.referral) {
    opening = `${answers.referral.name} suggested I reach out about the ${role} role at ${company}. ${why}${product}`;
  } else if (approach.opening === "achievement") {
    opening = `${achievement} I'd like to bring that to ${company} as your next ${role}. ${why}${product}`;
  } else {
    opening = `${why}${product} That's why the ${role} role stood out to me.`;
  }

  // ---------- body 1: the strongest match ----------
  const body1Parts = approach.opening === "achievement" && !answers.referral ? more : answers.strengths;
  const body1 = body1Parts.length
    ? body1Parts
        .map((b, i) => {
          const r = roleOf(profile, b);
          const sameEmployer = i > 0 && r && roleOf(profile, body1Parts[i - 1])?.company === r.company;
          const lead = sameEmployer ? "There, I also" : r ? `At ${r.company}, I` : "I also";
          return `${lead} ${lowerFirst(sentence(b))}`;
        })
        .join(" ") + " [How this matches what the posting needs most.]"
    : "[Your strongest experience for this role's top requirement, with a specific result.]";

  // ---------- body 2: gaps, why now, a story ----------
  const gapLines = answers.gaps.map((g) =>
    g.response
      ? `On ${g.keyword}: ${lowerFirst(sentence(g.response))}`
      : `${g.keyword} is newer to me, but [the related experience that transfers].`,
  );
  const reasons = (aboutYou?.whyNow ?? []).map((r) => WHY_NOW_REASONS[r].toLowerCase());
  const whyNow = reasons.length
    ? `Right now I'm looking for ${reasons.join(" and ")}${aboutYou?.whyNowNote ? `: ${lowerFirst(sentence(aboutYou.whyNowNote))}` : "."}`
    : aboutYou?.whyNowNote
      ? sentence(aboutYou.whyNowNote)
      : "";
  const story = aboutYou?.story ? `One moment I'm proud of: ${lowerFirst(sentence(aboutYou.story))}` : "";
  const body2Parts = [...gapLines, story, whyNow].filter(Boolean);
  const body2 = body2Parts.length ? body2Parts.join(" ") : "[Another skill or result that fits the role.]";

  // ---------- closing: a clear next step ----------
  const closing = conversational
    ? `I'd love to talk about what I could help ${company} build. Thanks for considering my application.`
    : `I would welcome the chance to discuss how I could contribute to ${company}'s [team or initiative]. Thank you for your consideration.`;

  const greeting = answers.recipientName ? `Dear ${answers.recipientName},` : "Dear Hiring Manager,";
  const signOff = `${conversational ? "Best regards," : "Sincerely,"}\n${profile.name}`;

  return {
    letter: [greeting, opening, body1, body2, closing, signOff].join("\n\n"),
    approach,
    alternatives: [],
    talkingPoints: answers.strengths.slice(0, 3),
  };
}
