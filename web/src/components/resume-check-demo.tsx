import { useState } from "react";
import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-react";

type Bullet = { before: string; after: string; flags: string[] };

// Example bullets: each "before" breaks rules Anvil's resume check catches.
const BULLETS: Bullet[] = [
  {
    before: "Responsible for the checkout page and its performance.",
    after: "Rebuilt the React checkout flow for an online grocery store, cutting load time from 4.1s to 1.6s",
    flags: ["Weak verb: “Responsible for”", "No number", "Ends with a period"],
  },
  {
    before: "I mentored three junior developers on our team",
    after: "Mentored 3 junior developers through code reviews and pairing, all promoted within a year",
    flags: ["Pronoun: “I”", "Number written as a word"],
  },
  {
    before: "Helped with migrating the design system to TypeScript",
    after: "Migrated a 120-component design system to TypeScript, used by 6 product teams",
    flags: ["Weak verb: “Helped with”", "No number"],
  },
];

/** The resume check, before and after its suggestions. */
export function ResumeCheckDemo() {
  const [fixed, setFixed] = useState(false);
  const issues = fixed ? 0 : BULLETS.reduce((n, b) => n + b.flags.length, 0);
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Frontend Engineer · Lumen Foods</p>
          <p className="mt-0.5 font-semibold">Mar 2022 – Present</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
            fixed ? "bg-primary-soft text-primary" : "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
          }`}
        >
          {fixed ? <IconCircleCheck className="size-3.5" /> : <IconAlertTriangle className="size-3.5" />}
          {fixed ? "No issues" : `${issues} issues`}
        </span>
      </div>
      <ul className="mt-5 space-y-3">
        {BULLETS.map((b) => (
          <li key={b.before} className="rounded-lg bg-wash p-3">
            <p className="text-sm">{fixed ? b.after : b.before}</p>
            {!fixed && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {b.flags.map((f) => (
                  <span key={f} className="rounded-md bg-amber-100/70 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
                    {f}
                  </span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">
        Technologies: React, TypeScript, Next.js, Storybook
      </p>
      <button
        type="button"
        onClick={() => setFixed((v) => !v)}
        className="mt-5 w-full rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-on-ink transition-colors hover:bg-ink/85"
      >
        {fixed ? "Show the first draft" : "Show it rewritten"}
      </button>
    </div>
  );
}
