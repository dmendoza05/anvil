/**
 * Checks that a cover letter keeps the shape of the cover-letter-generator
 * skill's template (.claude/skills/cover-letter-generator/SKILL.md): each
 * paragraph's sentence count (opening 2-3, body 3-4, closing 2-3), and each
 * paragraph doing its own job, so nothing is said in two of them.
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */
import type { Severity } from "./resume-check";

export type TemplateFinding = {
  rule: string;
  /** The message's id and values, for showing it in the interface language. */
  note: { id: string; vars?: Record<string, string | number> };
  severity: Severity;
  /** Index into the letter's paragraphs. */
  paragraph: number;
  message: string;
  /** The phrase it's about, as written in the letter. */
  excerpt?: string;
};

export const STOPWORDS = new Set(
  "a an and are as at be been but by for from has have i i'm in into is it its it's me my of on or our so that the their them they this to us was we were what which who will with you your you'll you're".split(
    " ",
  ),
);

export type Token = { word: string; start: number; end: number };

/** Words, lowercased, with their place in the text. Curly apostrophes count as straight. */
export function tokens(text: string): Token[] {
  return [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’+#.-]*/gu)].map((m) => {
    const raw = m[0].replace(/[.-]+$/, "");
    return { word: raw.toLowerCase().replace(/’/g, "'"), start: m.index!, end: m.index! + raw.length };
  });
}

/** Sentences, splitting at a stop followed by a space (not in "e.g." or "Node.js"), or at 。！？. */
export function sentences(paragraph: string): string[] {
  const out: string[] = [];
  let buffer = "";
  for (const m of paragraph.matchAll(/(?:[^.!?。！？]|[.!?]+(?![.!?\s]|$))+(?:[.!?]+(?=\s|$)|[。！？]+[」』”）]*|$)/g)) {
    buffer += m[0];
    if (/(?:\b(?:e\.g|i\.e|etc|Dr|Mr|Ms|Mrs|vs|Inc|Jr|Sr)\.)$/.test(buffer.trimEnd())) continue;
    if (buffer.trim()) out.push(buffer.trim());
    buffer = "";
  }
  if (buffer.trim()) out.push(buffer.trim());
  return out;
}

/** The longest run of the same words, in order, in both lists: [start in a, length]. */
export function longestRun(a: string[], b: string[]): [number, number] {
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

/** SKILL.md's sentences per paragraph: [min, max]. */
export function sentenceRange(index: number, count: number): [number, number] {
  return index === 0 || index === count - 1 ? [2, 3] : [3, 4];
}

export function templateFindings(paragraphs: string[]): TemplateFinding[] {
  const findings: TemplateFinding[] = [];

  // ---------- sentences per paragraph ----------
  // Only once the letter has the template's 3-4 paragraphs; the paragraph count is checked on its own.
  if (paragraphs.length >= 3 && paragraphs.length <= 4) {
    paragraphs.forEach((p, i) => {
      const count = sentences(p).length;
      const [min, max] = sentenceRange(i, paragraphs.length);
      if (count < min || count > max) {
        findings.push({
          rule: "sentence-count",
          severity: "suggestion",
          paragraph: i,
          message: `${count} sentences: the template gives this paragraph ${min}-${max}.`,
          note: { id: "sentenceCount", vars: { count, min, max } },
        });
      }
    });
  }

  // ---------- the same thing said twice ----------
  // Each paragraph has its own job: a story or sentence from one shouldn't come back in another.
  const split = paragraphs.map((p) => sentences(p).map((text) => ({ text, toks: tokens(text) })));
  split.forEach((later, j) => {
    for (const { text, toks } of later) {
      const words = toks.map((t) => t.word);
      for (let i = 0; i < j; i++) {
        const earlier = split[i].flatMap((s) => s.toks.map((t) => t.word));
        const [start, length] = longestRun(words, earlier);
        const content = words.slice(start, start + length).filter((w) => !STOPWORDS.has(w));
        if (length >= 6 && content.length >= 3) {
          findings.push({
            rule: "repeated",
            severity: "fix",
            paragraph: j,
            message: `Says again what paragraph ${i + 1} already said. Each paragraph has its own job: use each story once.`,
            note: { id: "repeated", vars: { n: i + 1 } },
            excerpt: text.slice(toks[start].start, toks[start + length - 1].end),
          });
          break;
        }
      }
    }
  });

  return findings;
}
