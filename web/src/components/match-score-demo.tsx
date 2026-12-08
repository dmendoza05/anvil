import { useEffect, useRef, useState } from "react";
import { IconCheck, IconX } from "@tabler/icons-react";

const HAVE = ["React", "TypeScript", "Next.js", "Accessibility", "Design systems", "Mentoring", "Performance", "Testing"];
const MISSING = ["GraphQL", "Playwright", "A/B testing"];
const SCORE = Math.round((HAVE.length / (HAVE.length + MISSING.length)) * 100);

/** The keyword match score: a ring that fills when it scrolls into view, and the breakdown. */
export function MatchScoreDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && setShown(true), { threshold: 0.4 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const r = 52;
  const circumference = 2 * Math.PI * r;
  return (
    <div ref={ref} className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-5">
        <div className="relative size-32 shrink-0">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
            <circle cx="60" cy="60" r={r} fill="none" stroke="var(--wash)" strokeWidth="10" />
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={shown ? circumference * (1 - SCORE / 100) : circumference}
              style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(0.2, 0.8, 0.2, 1)" }}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <span className="text-3xl font-bold tabular-nums">
              {SCORE}
              <span className="text-lg text-muted">%</span>
            </span>
          </div>
        </div>
        <div>
          <p className="font-semibold">Keyword match</p>
          <p className="mt-1 text-sm text-muted">
            {HAVE.length} of {HAVE.length + MISSING.length} terms from the posting are on your resume.
          </p>
        </div>
      </div>
      <div className="mt-6 space-y-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted uppercase">On your resume</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {HAVE.map((k) => (
              <span key={k} className="inline-flex items-center gap-1 rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                <IconCheck className="size-3" aria-hidden />
                {k}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Missing: worth a check</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MISSING.map((k) => (
              <span key={k} className="inline-flex items-center gap-1 rounded-md bg-wash px-2 py-1 text-xs font-medium text-muted">
                <IconX className="size-3" aria-hidden />
                {k}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
