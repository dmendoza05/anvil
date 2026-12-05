/**
 * Checks for what makes a cover letter read as machine-written, from the
 * cover-letter-generator skill's references (human-voice.md and
 * letter-content.md): stock phrases, phrases copied from the posting, resume
 * bullets restated, tool lists, sentences that spell out the match, and a
 * flat rhythm.
 *
 * The thresholds were tuned on two letters (one AI-written, one by a person):
 * judgment calls, not measured values. Change them when real letters show
 * they're off.
 *
 * Each finding names the paragraph and the phrase, so the editor can show it
 * beside the right paragraph. The phrase lists are English; the echo and tool
 * checks work in any language.
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */
import type { Voice } from "./cover-letter";
import type { Profile } from "./db/profile.server";
import { techTerms } from "./job-match";
import type { Severity } from "./resume-check";

export type VoiceFinding = {
  rule: string;
  /** The message's id and values, for showing it in the interface language. */
  note: { id: string; vars?: Record<string, string | number> };
  severity: Severity;
  /** Index into the letter's paragraphs; null for the letter as a whole. */
  paragraph: number | null;
  message: string;
  /** The phrase it's about, as written in the letter. */
  excerpt?: string;
};

export type LetterContext = {
  company?: string;
  /** The job's title: its words don't count as copied from the posting. */
  role?: string;
  /** The job description: phrases copied from it are flagged. */
  posting?: string | null;
  /** The resume the letter draws on: bullets restated are flagged, and its terms count as tools. */
  resume?: Profile | null;
  /** About you's voice: length and contractions are checked against it. */
  voice?: Voice | null;
};

// ---------- phrase lists ----------

/** Phrases any applicant could write: they tell the reader nothing about this one. */
const STOCK: RegExp[] = [
  /\bI(?:'d| would) welcome (?:a|the) (?:conversation|opportunity|chance)\b/i,
  /\bthank you for your time and consideration\b/i,
  /\bthank you for considering my application\b/i,
  /\b(?:I am|I'm) (?:passionate|excited|thrilled|eager) (?:about|to)\b/i,
  /\bpassionate about\b/i,
  /\b(?:I am|I'm) confident (?:that )?(?:I|my)\b/i,
  /\bproven track record\b/i,
  /\btrack record of\b/i,
  /\bhit the ground running\b/i,
  /\b(?:team player|results[- ]driven|detail[- ]oriented|self[- ]starter|go[- ]getter)\b/i,
  /\bfast[- ]paced environment\b/i,
  /\bleverage my\b/i,
  /\bbring my (?:skills|experience|expertise)\b/i,
  /\bmake a (?:meaningful|real|lasting|positive) (?:impact|difference)\b/i,
  /\bcontribute to (?:your|the) (?:team's|company's) (?:success|growth|mission)\b/i,
  /\bvaluable (?:asset|addition)\b/i,
  /\bunique (?:blend|combination|mix) of\b/i,
  /\bwealth of (?:experience|knowledge)\b/i,
  /\bstrong foundation in\b/i,
  /\b(?:deeply )?resonates? with me\b/i,
  /\bkeen interest\b/i,
  /\bin today's\b/i,
  /\bever[- ](?:evolving|changing)\b/i,
  /\bcutting[- ]edge\b/i,
  /\b(?:delve|tapestry|testament to|synergy|synergies)\b/i,
  /\bnot (?:just|only|merely) [^.,;]{1,40}?,? but (?:also )?/i,
];

/** Sentences that explain how the applicant fits the posting instead of letting the example show it. */
const MATCH_NARRATION: RegExp[] = [
  // "Like your LIMS, …", but not "I'd like your team to…"
  /(?<!(?:'d|’d|would|I) )\b(?:just )?like your \p{L}[\p{L}-]*/iu,
  /\byour (?:job )?(?:posting|description|listing|ad|requirements?) (?:describes|mentions|asks for|calls for|says|lists|emphasizes)\b/i,
  /\bclose to what you(?:r posting)? (?:describe|need|want|are looking for)/i,
  /\b(?:exactly|precisely) what (?:you|your team|the role) (?:need|needs|describe|describes|is looking for)/i,
  /\baligns? (?:perfectly |closely |well |directly )?with (?:your|the|this)\b/i,
  /\b(?:maps|translates|transfers) (?:directly |well )?(?:to|onto) (?:your|the|this)\b/i,
  /\b(?:directly|highly|closely) (?:relevant|applicable) to (?:your|the|this)\b/i,
  /\bmatch(?:es)? (?:your|the) (?:needs|requirements|qualifications)\b/i,
  /\bmakes? me (?:a )?(?:strong|great|good|ideal|perfect|natural) (?:fit|match|candidate)\b/i,
  /\b(?:has|have) (?:prepared|positioned|equipped) me (?:well )?(?:to|for)\b/i,
];

const STOPWORDS = new Set(
  "a an and are as at be been but by for from has have i i'm in into is it its it's me my of on or our so that the their them they this to us was we were what which who will with you your you'll you're".split(
    " ",
  ),
);

// ---------- text helpers ----------

type Token = { word: string; start: number; end: number };

/** Words, lowercased, with their place in the text. Curly apostrophes count as straight. */
function tokens(text: string): Token[] {
  return [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’+#.-]*/gu)].map((m) => {
    const raw = m[0].replace(/[.-]+$/, "");
    return { word: raw.toLowerCase().replace(/’/g, "'"), start: m.index!, end: m.index! + raw.length };
  });
}

/** Sentences with their offsets in the paragraph. */
function sentences(paragraph: string): { text: string; start: number }[] {
  const out: { text: string; start: number }[] = [];
  const re = /[^.!?]+(?:[.!?]+(?=\s|$)|$)/g;
  // Don't split "e.g." or "Dr." or "Node.js": only at a stop followed by a space.
  let buffer = "";
  let start = 0;
  for (const m of paragraph.matchAll(re)) {
    if (!buffer) start = m.index!;
    buffer += m[0];
    if (/(?:\b(?:e\.g|i\.e|etc|Dr|Mr|Ms|Mrs|vs|Inc|Jr|Sr)\.)$/.test(buffer.trimEnd())) continue;
    if (buffer.trim()) out.push({ text: buffer.trim(), start: start + (buffer.length - buffer.trimStart().length) });
    buffer = "";
  }
  if (buffer.trim()) out.push({ text: buffer.trim(), start });
  return out;
}

const SHINGLE = 5;

/** The 5-word sequences in a text, for finding phrases copied from it. */
function shingles(words: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i + SHINGLE <= words.length; i++) set.add(words.slice(i, i + SHINGLE).join(" "));
  return set;
}

/** The longest run of the same words, in order, in both lists: [start in a, length]. */
function longestRun(a: string[], b: string[]): [number, number] {
  let best: [number, number] = [0, 0];
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const row = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        row[j] = prev[j - 1] + 1;
        if (row[j] > best[1]) best = [i - row[j], row[j]];
      }
    }
    prev = row;
  }
  return best;
}

function resumeLines(resume: Profile): string[] {
  return [
    resume.summary,
    ...(resume.experience ?? []).flatMap((e) => e.bullets),
    ...(resume.projects ?? []).map((p) => p.description),
  ].filter((l): l is string => Boolean(l && l.trim()));
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ---------- the check ----------

export function voiceFindings(paragraphs: string[], ctx: LetterContext): VoiceFinding[] {
  const findings: VoiceFinding[] = [];
  const seen = new Set<string>();
  const add = (
    rule: string,
    severity: Severity,
    paragraph: number | null,
    message: string,
    note: VoiceFinding["note"],
    excerpt?: string,
  ) => {
    // Two patterns can catch the same sentence: report it once.
    const key = `${rule}|${paragraph}|${excerpt ?? ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ rule, note, severity, paragraph, message, ...(excerpt && { excerpt }) });
  };

  paragraphs.forEach((p, i) => {
    for (const re of STOCK) {
      const hit = p.match(re);
      if (hit) add("stock-phrase", "fix", i, "A stock phrase: any applicant could write it. Say it as you would out loud, or cut it.", { id: "stockPhrase" }, hit[0].trim());
    }
    for (const re of MATCH_NARRATION) {
      const hit = p.match(re);
      if (hit) {
        const sentence = sentences(p).find((s) => s.text.includes(hit[0]))?.text ?? hit[0];
        add("match-narration", "fix", i, "Spells out how you match the posting. Let the example make the point: they'll see the connection.", { id: "matchNarration" }, sentence);
      }
    }
  });

  // ---------- copied from the posting ----------
  if (ctx.posting) {
    const posting = shingles(tokens(ctx.posting).map((t) => t.word));
    // Words that are fine to share with the posting: the company, the job title, the tools.
    const ownWords = new Set(
      [ctx.company ?? "", ctx.role ?? "", ...techTerms(ctx.posting, ctx.resume)].flatMap((s) => tokens(s).map((t) => t.word)),
    );
    paragraphs.forEach((p, i) => {
      const toks = tokens(p);
      const words = toks.map((t) => t.word);
      let runStart = -1;
      let runEnd = -1;
      const flush = () => {
        if (runStart < 0) return;
        const span = words.slice(runStart, runEnd);
        const content = span.filter((w) => !STOPWORDS.has(w) && !ownWords.has(w));
        if (content.length >= 3) {
          add(
            "posting-echo",
            span.length >= 8 ? "fix" : "suggestion",
            i,
            "Copied from the posting. They wrote it, so it tells them nothing new: say what it means to you instead.",
            { id: "postingEcho" },
            p.slice(toks[runStart].start, toks[runEnd - 1].end),
          );
        }
        runStart = -1;
      };
      for (let k = 0; k + SHINGLE <= words.length; k++) {
        if (posting.has(words.slice(k, k + SHINGLE).join(" "))) {
          if (runStart < 0) runStart = k;
          runEnd = k + SHINGLE;
        } else if (runStart >= 0 && k >= runEnd) {
          flush();
        }
      }
      flush();
    });
  }

  // ---------- restated from the resume ----------
  if (ctx.resume) {
    const lines = resumeLines(ctx.resume).map((l) => tokens(l).map((t) => t.word)).filter((l) => l.length >= 6);
    paragraphs.forEach((p, i) => {
      for (const s of sentences(p)) {
        const toks = tokens(s.text);
        const words = toks.map((t) => t.word);
        let best: [number, number] = [0, 0];
        let lineLength = 0;
        for (const line of lines) {
          const run = longestRun(words, line);
          if (run[1] > best[1]) [best, lineLength] = [run, line.length];
        }
        // Eight words in a row, or most of a short bullet.
        if (best[1] >= 8 || (best[1] >= 6 && best[1] >= lineLength * 0.6)) {
          add(
            "resume-echo",
            "fix",
            i,
            "Repeats your resume, which they'll read anyway. Tell what happened instead: the problem, what you did, what changed.",
            { id: "resumeEcho" },
            s.text.slice(toks[best[0]].start, toks[best[0] + best[1] - 1].end),
          );
        }
      }
    });
  }

  // ---------- tool lists ----------
  // A list: three or more tools in a row ("Git, Docker, and GitLab CI"), or five in one sentence.
  // Naming two or three while addressing a gap ("React and Python, which I'm learning") isn't one.
  const LIST = /(?:[^,;:.()]{1,30},\s+){2,}(?:and |or )?[^,;:.()]{1,30}/g;
  paragraphs.forEach((p, i) => {
    let listed = false;
    for (const s of sentences(p)) {
      const terms = [...new Set(techTerms(s.text, ctx.resume))];
      const inList = [...s.text.matchAll(LIST)].some((m) => new Set(techTerms(m[0], ctx.resume)).size >= 3);
      if (terms.length >= 5 || (inList && terms.length >= 3)) {
        listed = true;
        add("tool-list", "fix", i, `Lists ${terms.length} tools (${terms.join(", ")}). Your resume has them: name the one that matters here, if any.`, { id: "toolList", vars: { count: terms.length, tools: terms.join(", ") } }, s.text);
      }
    }
    const terms = [...new Set(techTerms(p, ctx.resume))];
    if (!listed && terms.length >= 4) {
      add("tool-list", "suggestion", i, `Names ${terms.length} tools (${terms.join(", ")}). One per paragraph is plenty; the rest are on your resume.`, { id: "toolsInParagraph", vars: { count: terms.length, tools: terms.join(", ") } });
    }
  });

  // ---------- rhythm and voice ----------
  const body = paragraphs.join("\n\n");
  const lengths = paragraphs.flatMap((p) => sentences(p).map((s) => tokens(s.text).length)).filter((n) => n > 0);
  if (lengths.length >= 6) {
    const avg = mean(lengths);
    const spread = Math.sqrt(mean(lengths.map((n) => (n - avg) ** 2))) / avg;
    if (avg > 22) {
      add("monotone", "suggestion", null, `Sentences run long (${Math.round(avg)} words on average). Break a few up; a short one after a long one lands.`, { id: "longSentences", vars: { words: Math.round(avg) } });
    } else if (spread < 0.3) {
      add("monotone", "suggestion", null, `Sentences are all about the same length (${Math.round(avg)} words). Vary them: a short one stands out.`, { id: "sameLength", vars: { words: Math.round(avg) } });
    }
  }
  const dashes = (body.match(/—/g) ?? []).length;
  if (dashes > 2) add("dashes", "suggestion", null, `${dashes} em dashes. Use a period or comma for most of them.`, { id: "dashes", vars: { count: dashes } });

  if (ctx.voice?.formality === "conversational" && body && !/\b\w+['’](?:m|re|ve|ll|d)\b|n['’]t\b/i.test(body)) {
    add("contractions", "suggestion", null, "No contractions, but About you says conversational. Write I'm, I've, don't where you'd say them.", { id: "contractions" });
  }
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  if (ctx.voice?.style === "concise" && words > 300) {
    add("concise", "suggestion", null, `${words} words, and About you says concise: aim for 250-300.`, { id: "concise", vars: { words } });
  }

  return findings;
}
