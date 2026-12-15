/**
 * Finds text a cover letter copies from the resume or the job posting.
 * SKILL.md's premise is that a letter adds "context a resume can't convey":
 * the hiring manager reads the resume anyway and wrote the posting, so copied
 * text tells them nothing new.
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */
import { longestRun, sentences, STOPWORDS, tokens, type TemplateFinding } from "./cover-letter-template-check";
import type { Profile } from "./db/profile.server";

export type CopySources = {
  /** Resume bullets, project descriptions and the summary. */
  resumeLines?: string[];
  /** The job description. */
  posting?: string | null;
  /** The company and the job title: sharing their words with the posting is fine. */
  names?: string[];
};

/** The resume text a letter shouldn't repeat: the summary, bullets and project descriptions. */
export function resumeLinesOf(resume: Profile | null | undefined): string[] {
  if (!resume) return [];
  return [
    resume.summary,
    ...(resume.experience ?? []).flatMap((e) => e.bullets),
    ...(resume.projects ?? []).map((p) => p.description),
  ].filter((l): l is string => Boolean(l && l.trim()));
}

/** Words in a row the letter may share with the posting before it counts as copied. */
const SHINGLE = 5;

/** The 5-word sequences in a text, for finding phrases copied from it. */
function shingles(words: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i + SHINGLE <= words.length; i++) set.add(words.slice(i, i + SHINGLE).join(" "));
  return set;
}

/**
 * Words the posting capitalizes mid-sentence: tools and names ("React",
 * "Next.js", "AWS"). Naming the same tools as the posting isn't copying it.
 */
function namedTerms(posting: string): Set<string> {
  const named = new Set<string>();
  for (const m of posting.matchAll(/(?<![.!?]\s|^)\b([A-Z][\p{L}\p{N}.+#-]*)/gmu)) named.add(m[1].toLowerCase().replace(/[.-]+$/, ""));
  return named;
}

export function copyFindings(paragraphs: string[], sources: CopySources): TemplateFinding[] {
  const findings: TemplateFinding[] = [];

  // ---------- restated from the resume ----------
  const lines = (sources.resumeLines ?? []).map((l) => tokens(l).map((t) => t.word)).filter((l) => l.length >= 6);
  if (lines.length) {
    paragraphs.forEach((p, i) => {
      for (const s of sentences(p)) {
        const toks = tokens(s);
        const words = toks.map((t) => t.word);
        let best: [number, number] = [0, 0];
        let lineLength = 0;
        for (const line of lines) {
          const run = longestRun(words, line);
          if (run[1] > best[1]) [best, lineLength] = [run, line.length];
        }
        // Copied word for word: eight words in a row, or most of a short bullet.
        // A result said again in other words is fine: SKILL.md asks for one.
        if (best[1] >= 8 || (best[1] >= 6 && best[1] >= lineLength * 0.6)) {
          const excerpt = s.slice(toks[best[0]].start, toks[best[0] + best[1] - 1].end);
          findings.push({
            rule: "resume-echo",
            severity: "fix",
            paragraph: i,
            message:
              "Copies the resume word for word. Keep the result, but say it in your own words and add what happened: the problem, what you did, what changed.",
            note: { id: "resumeEcho" },
            excerpt,
          });
        }
      }
    });
  }

  // ---------- copied from the posting ----------
  if (sources.posting) {
    const posting = shingles(tokens(sources.posting).map((t) => t.word));
    const own = new Set([
      ...(sources.names ?? []).flatMap((n) => tokens(n).map((t) => t.word)),
      ...namedTerms(sources.posting),
    ]);
    paragraphs.forEach((p, i) => {
      const toks = tokens(p);
      const words = toks.map((t) => t.word);
      let runStart = -1;
      let runEnd = -1;
      const flush = () => {
        if (runStart < 0) return;
        const span = words.slice(runStart, runEnd);
        const content = span.filter((w) => !STOPWORDS.has(w) && !own.has(w));
        if (content.length >= 3) {
          findings.push({
            rule: "posting-echo",
            severity: span.length >= 8 ? "fix" : "suggestion",
            paragraph: i,
            message: "Copied from the posting. They wrote it, so it tells them nothing new: say what it means to you instead.",
            note: { id: "postingEcho" },
            excerpt: p.slice(toks[runStart].start, toks[runEnd - 1].end),
          });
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

  return findings;
}
