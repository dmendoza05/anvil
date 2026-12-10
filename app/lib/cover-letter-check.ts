/**
 * Automated parts of the cover-letter-generator skill's quality checklist
 * (.claude/skills/cover-letter-generator/SKILL.md). Like the resume check, it
 * catches what a program can (length, cliché openers and closers, a missing
 * number or call to action, leftover placeholders) and leaves judging the
 * writing to people and the agent. It also checks the template's shape: each
 * paragraph's sentence count, and nothing said twice
 * (cover-letter-template-check.ts), and for text copied from the resume or
 * the posting (cover-letter-copy-check.ts).
 *
 * Shared by the check_cover_letter tool and the letter editor in the app.
 * Relative imports only: the MCP server loads this outside Vite.
 */
import { COVER_LETTER_LIMITS } from "./cover-letter";
import { copyFindings, type CopySources } from "./cover-letter-copy-check";
import { sentences, templateFindings, type TemplateFinding } from "./cover-letter-template-check";
import type { Finding, Severity } from "./resume-check";

/**
 * What the check needs besides the letter: the company, to see that it's named,
 * and the posting's requirements the resume doesn't show (with the ones the
 * user chose to address), to see that they aren't left unsaid.
 */
export type LetterContext = {
  company?: string | null;
  gaps?: { required: string[]; picked: string[] };
  /** The resume and posting, to catch text copied from them. */
  copy?: CopySources;
  /** About you's words the user would never use. */
  avoidWords?: string[];
};

/** Where the letter uses a word the user would never use. */
export function avoidWordFindings(paragraphs: string[], words: string[]): TemplateFinding[] {
  const found: TemplateFinding[] = [];
  for (const word of words) {
    // "leverage" also catches "leverages", "leveraged"…
    const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    if (!escaped) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?:s|es|d|ed|ing|ly)?(?![\\p{L}\\p{N}])`, "iu");
    paragraphs.forEach((paragraph, i) => {
      for (const sentence of sentences(paragraph)) {
        const match = sentence.match(re);
        if (!match) continue;
        found.push({
          rule: "Your words",
          note: { id: "avoidWord", vars: { word: match[0] } },
          severity: "fix",
          paragraph: i,
          message: `Uses "${match[0]}", which the user listed under words they'd never use. Reword it.`,
          excerpt: match[0],
        });
        return;
      }
    });
  }
  return found;
}

// Capitalized words in a requirement that aren't the tool or field itself.
const GAP_FILLER = new Set(["a", "an", "the", "building", "degree", "experience", "strong", "with", "in", "or", "and"]);

/** The names a requirement turns on: "React or Next.js" → React, Next.js; "Degree in CS…" → CS. */
function gapTerms(label: string): string[] {
  return (label.match(/[A-Z][\w.+#-]*/g) ?? []).map((w) => w.replace(/[.,]+$/, "")).filter((w) => !GAP_FILLER.has(w.toLowerCase()));
}

/**
 * The posting's required skills the resume doesn't show that nothing addresses:
 * none until the user has skipped Gaps (picking some means they chose which to
 * raise), and, with a letter, only those the letter doesn't name either.
 */
export function unaddressedGaps(gaps: LetterContext["gaps"], letter?: string): string[] {
  if (!gaps || gaps.picked.length > 0) return [];
  return gaps.required.filter((g) => !letter || !gapTerms(g).some((term) => hasWords(letter, term)));
}

/**
 * A finding, with the paragraph it's in (an index into the letter's paragraphs)
 * when it's about one. `note` names its message and values, so the editor can
 * show it in the interface language; `message` is the English, for agents.
 */
export type CoverLetterFinding = Finding & { paragraph?: number; note: FindingNote };

export type FindingNote = { id: string; vars?: Record<string, string | number> };

export type CoverLetterCheck = {
  /** Words in the letter's paragraphs, not counting the greeting and sign-off (the skill's 250-400). */
  wordCount: number;
  paragraphs: number;
  findings: CoverLetterFinding[];
};

export type LetterParts = {
  greeting: string | null;
  paragraphs: string[];
  signOff: string | null;
};

// Greetings and sign-offs in the interface languages: English, Spanish, French, Japanese, Chinese.
// "Sincerely," and friends, alone on a line.
const SIGN_OFF =
  /^((sincerely|best|best regards|best wishes|kind regards|warm regards|warmly|regards|respectfully|thank you|thanks|cheers|with gratitude|all the best|atentamente|cordialmente|sinceramente|saludos|saludos cordiales|un saludo|un cordial saludo|muchas gracias|gracias|cordialement|bien cordialement|sincèrement|respectueusement|bien à vous|salutations distinguées|敬具|よろしくお願いいたします|よろしくお願い致します|よろしくお願い申し上げます|何卒よろしくお願い申し上げます|此致|敬礼|祝好|顺祝商祺)\s*[,，、。.!！]?|(veuillez agréer|je vous prie d['’]agréer)\b.*)$/i;
const GREETING =
  /^((dear|hi|hello|greetings|to|estimad(o|a|os|as)|querid(o|a|os|as)|apreciad(o|a|os|as)|hola|a quien corresponda|bonjour|cher|chère|chers|madame|monsieur|à qui de droit)(?!\p{L})|拝啓|尊敬的|亲爱的|您好|敬启者|関係者各位|.{0,60}(様|御中)[、,：:]?(\n|$))/iu;

/** Opening Don'ts. */
const CLICHE_OPENINGS: [RegExp, string, string][] = [
  [/\bI am writing to (apply|express|submit)\b|\bI'm writing to (apply|express)\b/i, '"I am writing to apply…" is the opener the skill says to avoid. Lead with a hook instead.', "writingToApply"],
  [/\b(perfect|ideal|best) (candidate|fit) for\b/i, "Let them decide you're the perfect candidate: show the experience that makes the case.", "perfectCandidate"],
  [/\b(saw|found|came across) (your|the) (job )?(posting|listing|ad|advert|opening)\b/i, "Where you saw the posting isn't news to them. Open with something about them or what you've done.", "sawPosting"],
];

/** Closing Don'ts. */
const CLICHE_CLOSINGS: [RegExp, string, string][] = [
  [/\bI look forward to hearing from you\b/i, '"I look forward to hearing from you" is passive. Suggest a next step instead.', "lookForward"],
  [/\b(please find|attached is|I have attached|I've attached) (my )?(resume|CV)\b|\bresume (is )?attached\b/i, "They know your resume is attached. Use the space for something they don't know.", "resumeAttached"],
  [/\bavailable (for an interview )?at your (earliest )?convenience\b/i, '"At your convenience" reads as eager. Suggest a conversation with confidence instead.', "atYourConvenience"],
];

const CALL_TO_ACTION =
  /(?<!\p{L})(discuss|talk|conversation|meet|meeting|chat|call|connect|interview|speak|share more|walk you through|conversar|conversación|conversemos|hablar|hablemos|reunión|reunirnos|entrevista|llamada|comentar|charlar|discuter|échanger|échange|entretien|rencontrer|rencontre|parler|appel)(?!\p{L})|面接|面談|お話|ご相談|お会い|面试|面谈|面聊|交流|沟通|详谈|讨论|聊/iu;

const short = (text: string, max = 70) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const LEGAL_SUFFIX = /[,.]?\s+(inc|incorporated|corp|corporation|co|company|llc|ltd|limited|plc|gmbh|s\.?a|ag|group|holdings)\.?$/i;

/** A Japanese or Chinese character (not their punctuation). */
const CJK = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]/u;

/**
 * Whether the letter names the company the way people do: "Zymo" or "Zymo's"
 * counts for "Zymo Research Corporation", as does the full name.
 */
export function namesCompany(text: string, company: string): boolean {
  let core = company.trim();
  while (LEGAL_SUFFIX.test(core)) core = core.replace(LEGAL_SUFFIX, "").trim();
  const first = core.split(/\s+/)[0] ?? "";
  if (hasWords(text, core)) return true;
  // The first word alone, when it's distinctive enough ("The" or "A" isn't).
  return first.length >= 3 && !/^(the|an?)$/i.test(first) && hasWords(text, first);
}

/** The phrase as whole words: "Shop" isn't in "Shopify". */
function hasWords(text: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Japanese and Chinese don't put spaces around a name, so their characters bound a word too.
  const edge = `(?:[^\\p{L}]|${CJK.source})`;
  return new RegExp(`(^|${edge})${escaped}(?=$|${edge})`, "iu").test(text);
}

/**
 * Words, for the length range. Japanese and Chinese aren't spaced into words:
 * about two of their characters count as one (an estimate).
 */
export function countWords(text: string): number {
  const characters = text.match(new RegExp(CJK, "gu"))?.length ?? 0;
  const rest = text.replace(new RegExp(CJK, "gu"), " ").match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0;
  return rest + Math.round(characters / 2);
}

/** Splits a letter into its greeting, paragraphs and sign-off (blank lines between paragraphs). */
export function splitLetter(letter: string): LetterParts {
  const blocks = letter
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  let greeting: string | null = null;
  const first = blocks[0];
  if (first && GREETING.test(first)) {
    // "Dear Ms. Chen,\nFirst paragraph…" without a blank line between them.
    const [line, ...rest] = first.split("\n");
    if (line.length <= 120) {
      greeting = line.trim();
      if (rest.length) blocks[0] = rest.join("\n").trim();
      else blocks.shift();
    }
  }

  let signOff: string | null = null;
  for (let i = blocks.length - 1; i >= Math.max(0, blocks.length - 2) && signOff === null; i--) {
    const lines = blocks[i].split("\n");
    const at = lines.findIndex((l) => SIGN_OFF.test(l.trim()));
    if (at < 0) continue;
    // Everything from the sign-off line on, including a name in the block after it.
    signOff = [lines.slice(at).join("\n"), ...blocks.slice(i + 1)].join("\n").trim();
    const before = lines.slice(0, at).join("\n").trim();
    blocks.splice(i, blocks.length - i, ...(before ? [before] : []));
  }

  return { greeting, paragraphs: blocks, signOff };
}

export function checkCoverLetter(letter: string, context: LetterContext = {}): CoverLetterCheck {
  const { company } = context;
  const { greeting, paragraphs, signOff } = splitLetter(letter);
  const findings: CoverLetterFinding[] = [];
  const add = (
    rule: string,
    severity: Severity,
    where: string,
    message: string,
    note: FindingNote,
    excerpt?: string,
    paragraph?: number,
  ) =>
    findings.push({
      rule,
      severity,
      where,
      message,
      note,
      ...(excerpt && { excerpt: short(excerpt, 120) }),
      ...(paragraph !== undefined && { paragraph }),
    });

  const body = paragraphs.join("\n\n");
  const wordCount = countWords(body);
  const opening = paragraphs[0] ?? "";
  const closing = paragraphs.length > 1 ? paragraphs[paragraphs.length - 1] : "";
  const whereIs = (i: number) =>
    i === 0 ? "Opening" : i === paragraphs.length - 1 ? "Closing" : `Paragraph ${i + 1}`;

  const placeholder = letter.match(/\[[^\]\n]{1,60}\]/);
  if (placeholder) {
    const at = paragraphs.findIndex((p) => p.includes(placeholder[0]));
    add("placeholder", "fix", at >= 0 ? whereIs(at) : "Letter", "Fill in or remove the placeholder.", { id: "placeholder" }, placeholder[0], at >= 0 ? at : undefined);
  }

  if (!greeting) {
    add("greeting", "suggestion", "Greeting", 'Start with a greeting: "Dear [name]," or "Dear Hiring Manager,".', { id: "greetingMissing" });
  } else if (/to whom it may concern|a quien corresponda|à qui de droit|敬启者|関係者各位/i.test(greeting)) {
    add("greeting", "fix", "Greeting", '"To Whom It May Concern" is too impersonal. Use a name, "Dear Hiring Manager," or "Dear [Team] Team,".', { id: "greetingImpersonal" }, greeting);
  }

  if (wordCount < COVER_LETTER_LIMITS.minWords || wordCount > COVER_LETTER_LIMITS.maxWords) {
    add(
      "length",
      "fix",
      "Letter",
      wordCount < COVER_LETTER_LIMITS.minWords
        ? `${wordCount} words: aim for ${COVER_LETTER_LIMITS.minWords}-${COVER_LETTER_LIMITS.maxWords}. Add a specific result or what draws you to the company.`
        : `${wordCount} words: aim for ${COVER_LETTER_LIMITS.minWords}-${COVER_LETTER_LIMITS.maxWords}. Cut what your resume already says.`,
      {
        id: wordCount < COVER_LETTER_LIMITS.minWords ? "tooShort" : "tooLong",
        vars: { words: wordCount, min: COVER_LETTER_LIMITS.minWords, max: COVER_LETTER_LIMITS.maxWords },
      },
    );
  }
  if (paragraphs.length > 0 && (paragraphs.length < 3 || paragraphs.length > 4)) {
    add("paragraphs", "suggestion", "Letter", `${paragraphs.length} paragraph${paragraphs.length === 1 ? "" : "s"}: the skill's structure is 3-4 (opening, 1-2 body paragraphs, closing).`, { id: "paragraphs", vars: { count: paragraphs.length } });
  }

  for (const [re, message, id] of CLICHE_OPENINGS) {
    paragraphs.forEach((p, i) => {
      const hit = p.match(re);
      if (hit) add("cliche-opening", "fix", whereIs(i), message, { id }, hit[0], i);
    });
  }
  if (/^I\b/.test(opening)) {
    add("starts-with-i", "suggestion", "Opening", 'Don\'t start with "I": open with them, or with a hook.', { id: "startsWithI" }, opening, 0);
  }

  for (const [re, message, id] of CLICHE_CLOSINGS) {
    paragraphs.forEach((p, i) => {
      const hit = p.match(re);
      if (hit) add("cliche-closing", "fix", whereIs(i), message, { id }, hit[0], i);
    });
  }
  if (closing && !CALL_TO_ACTION.test(closing)) {
    add("call-to-action", "suggestion", "Closing", "End with a clear next step, such as a conversation about what you'd bring.", { id: "callToAction" }, undefined, paragraphs.length - 1);
  }

  if (body && !/\d/.test(body)) {
    add("no-metric", "suggestion", "Letter", "No number anywhere. Include at least one specific result (%, users, time saved, team size) if your resume has one.", { id: "noMetric" });
  }
  if (company && body && !namesCompany(body, company)) {
    add("company", "suggestion", "Letter", `${company} isn't named. Say what specifically draws you to them.`, { id: "company", vars: { company } });
  }

  if (!signOff) {
    add("sign-off", "suggestion", "Sign-off", 'End with a sign-off and your name: "Sincerely," then your name.', { id: "signOffMissing" });
  } else if (signOff.split("\n").every((l) => SIGN_OFF.test(l.trim()))) {
    add("sign-off", "suggestion", "Sign-off", "Put your name under the sign-off.", { id: "signOffName" }, signOff);
  }

  const missing = unaddressedGaps(context.gaps, body);
  if (body && missing.length) {
    add(
      "gaps",
      "suggestion",
      "Letter",
      `The posting requires ${missing.join("; ")}, which the resume doesn't show, and the letter doesn't address it. Hiring managers notice. Don't invent how the user is closing the gap: ask them (What else you bring, in the questionnaire).`,
      { id: "gaps", vars: { gaps: missing.join(" · ") } },
    );
  }

  for (const f of [
    ...templateFindings(paragraphs),
    ...copyFindings(paragraphs, context.copy ?? {}),
    ...avoidWordFindings(paragraphs, context.avoidWords ?? []),
  ]) {
    add(f.rule, f.severity, whereIs(f.paragraph), f.message, f.note, f.excerpt, f.paragraph);
  }

  return { wordCount, paragraphs: paragraphs.length, findings };
}

/** The companies in `companies` that `text` names, as whole words. */
export function namedCompanies(text: string, companies: string[]): string[] {
  const lower = text.toLowerCase();
  return companies.filter((c) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(lower),
  );
}

/** The [blanks] in a base letter draft. */
const BLANK = /\[[^\]\n]{1,80}\]/g;

/**
 * What's wrong with an AI draft of the base letter, which keeps what's about one
 * job as [blanks]: none at all, too long once the blanks are left out, a company
 * the user applied to named outright, or one of their avoided words.
 */
export function baseDraftProblems(text: string, context: { companies: string[]; avoidWords: string[] }): string[] {
  const problems: string[] = [];
  if (!text.match(BLANK)) problems.push("Leave what's about one job as [blanks], such as [company] and [role].");
  const words = text.replace(BLANK, " ").split(/\s+/).filter(Boolean).length;
  if (words > COVER_LETTER_LIMITS.baseWords) {
    problems.push(`It's ${words} words without the blanks. Keep it under ${COVER_LETTER_LIMITS.baseWords}, so each job's parts still fit on one page.`);
  }
  for (const company of namedCompanies(text.replace(BLANK, " "), context.companies)) {
    problems.push(`It names "${company}". Write [company] instead, so each letter names the right one.`);
  }
  const { paragraphs } = splitLetter(text);
  for (const f of avoidWordFindings(paragraphs, context.avoidWords)) problems.push(f.message);
  return problems;
}
