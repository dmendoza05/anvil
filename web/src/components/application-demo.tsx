import { useState } from "react";
import { IconDownload, IconSparkles } from "@tabler/icons-react";

const TABS = ["Resume", "Before and after", "Job details"] as const;
type Tab = (typeof TABS)[number];

/** An application's page, as in the app: three tabs over one job. */
export function ApplicationDemo() {
  const [tab, setTab] = useState<Tab>("Resume");
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-navy/5 dark:shadow-black/30">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="font-semibold">Senior Frontend Engineer</p>
          <p className="text-sm text-muted">Northwind Labs · Remote</p>
        </div>
        <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 dark:bg-sky-400/10 dark:text-sky-300">Applied</span>
      </div>
      <div role="tablist" aria-label="Application" className="flex gap-1 overflow-x-auto border-b border-line px-3">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
              tab === t ? "border-primary text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="min-h-[340px] p-5">
        {tab === "Resume" && <ResumeTab />}
        {tab === "Before and after" && <DiffTab />}
        {tab === "Job details" && <DetailsTab />}
      </div>
    </div>
  );
}

function ResumeTab() {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_1.1fr]">
      <div className="space-y-3">
        <p className="text-xs font-medium tracking-wide text-muted uppercase">Skills, ordered for this job</p>
        <div className="flex flex-wrap gap-1.5">
          {["React", "TypeScript", "Accessibility", "Design systems", "Next.js", "Testing"].map((s, i) => (
            <span
              key={s}
              className={`rounded-md px-2 py-1 text-xs font-medium ${i < 3 ? "bg-primary-soft text-primary" : "bg-wash text-ink/70"}`}
            >
              {s}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-medium text-on-ink">
            <IconSparkles className="size-3.5" aria-hidden />
            Tailor with Claude
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium">
            <IconDownload className="size-3.5" aria-hidden />
            Download PDF
          </span>
        </div>
        <p className="text-xs text-muted">Saved with this application only. Your resume doesn't change.</p>
      </div>
      <div className="rounded-lg border border-black/10 bg-white p-4 font-serif text-[11px] leading-snug text-neutral-900 shadow-inner dark:border-white/10 dark:shadow-none">
        <p className="text-center text-sm font-bold tracking-wide">DANIEL MENDOZA</p>
        <p className="text-center text-[10px] text-neutral-500">daniel@example.com · github.com/dmendoza05</p>
        <p className="mt-3 border-b border-black/20 pb-0.5 text-[10px] font-bold tracking-wider">EXPERIENCE</p>
        <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 font-semibold">
          <span>Frontend Engineer, Lumen Foods</span>
          <span className="font-normal">2022 – Present</span>
        </p>
        <ul className="mt-1 list-disc space-y-0.5 ps-4">
          <li className="bg-lime/40">Led the accessibility audit of the checkout, fixing 40 WCAG issues</li>
          <li>Rebuilt the React checkout flow, cutting load time from 4.1s to 1.6s</li>
          <li>Migrated a 120-component design system to TypeScript</li>
        </ul>
        <p className="mt-3 border-b border-black/20 pb-0.5 text-[10px] font-bold tracking-wider">PROJECTS</p>
        <p className="mt-1.5 font-semibold">a11y-lint · open source</p>
      </div>
    </div>
  );
}

function DiffTab() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="rounded-lg border border-line p-4">
        <p className="text-xs font-medium tracking-wide text-muted uppercase">Your resume</p>
        <ul className="mt-3 space-y-2 text-sm">
          <li>Rebuilt the React checkout flow, cutting load time from 4.1s to 1.6s</li>
          <li>Migrated a 120-component design system to TypeScript</li>
          <li className="rounded bg-rose-50 px-1 text-rose-700 line-through decoration-rose-300 dark:bg-rose-400/10 dark:text-rose-300 dark:decoration-rose-400/50">
            Organized the team's monthly lunch-and-learn
          </li>
          <li>Led the accessibility audit of the checkout, fixing 40 WCAG issues</li>
        </ul>
      </div>
      <div className="rounded-lg border border-primary/30 bg-primary-soft/40 p-4">
        <p className="text-xs font-medium tracking-wide text-primary uppercase">Tailored for Northwind</p>
        <ul className="mt-3 space-y-2 text-sm">
          <li className="rounded bg-lime/40 px-1 dark:bg-lime/15">Led the accessibility audit of the checkout, fixing 40 WCAG issues</li>
          <li>Rebuilt the React checkout flow, cutting load time from 4.1s to 1.6s</li>
          <li>Migrated a 120-component design system to TypeScript</li>
        </ul>
        <p className="mt-4 text-xs text-muted">Moved up: what the posting asks for. Left out: what it doesn't.</p>
      </div>
    </div>
  );
}

function DetailsTab() {
  const rows: [string, string][] = [
    ["Company", "Northwind Labs"],
    ["Job title", "Senior Frontend Engineer"],
    ["Link", "jobs.example.com/northwind/4821"],
    ["Status", "Applied · Nov 28"],
  ];
  return (
    <div className="space-y-4">
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line px-3 py-2">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="mt-0.5 truncate text-sm font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-lg border border-line px-3 py-2">
        <p className="text-xs text-muted">Job description</p>
        <p className="mt-1 line-clamp-4 text-sm text-ink/80">
          We're looking for a senior frontend engineer to own our design system and lead accessibility across the
          product. You'll work in React and TypeScript, mentor engineers, and partner with design on GraphQL-backed
          features. Experience with Playwright and A/B testing is a plus.
        </p>
      </div>
    </div>
  );
}
