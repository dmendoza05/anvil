import { useState, type ReactNode } from "react";
import { IconAlertTriangle } from "@tabler/icons-react";

/** The templates in the app (app/lib/resume-templates.ts), with what the demo needs to draw them. */
const TEMPLATES = [
  { id: "classic", label: "Classic", ats: true },
  { id: "modern", label: "Modern", ats: true },
  { id: "compact", label: "Compact", ats: true },
  { id: "serif", label: "Serif", ats: true },
  { id: "sidebar", label: "Sidebar", ats: false },
  { id: "columns", label: "Columns", ats: false },
] as const;
type Template = (typeof TEMPLATES)[number]["id"];

/** Each template's look on the demo page: type, heading style, accent. Paper stays white in dark mode. */
const LOOK: Record<Template, { font: string; name: string; headline: string; contacts: string; heading: string; gap: string; text: string }> = {
  classic: {
    font: "font-sans",
    name: "text-center text-lg font-bold tracking-tight",
    headline: "text-center text-neutral-600",
    contacts: "text-center",
    heading: "border-b border-neutral-300 text-[8px] font-bold tracking-widest uppercase",
    gap: "space-y-3",
    text: "text-[9px]",
  },
  modern: {
    font: "font-sans",
    name: "text-xl font-semibold tracking-tight text-sky-800",
    headline: "text-neutral-600",
    contacts: "",
    heading: "border-b-2 border-sky-800/25 text-[10px] font-semibold text-sky-800",
    gap: "space-y-4",
    text: "text-[9px]",
  },
  compact: {
    font: "font-sans",
    name: "text-center text-base font-bold tracking-tight",
    headline: "text-center text-neutral-600",
    contacts: "text-center",
    heading: "border-b border-neutral-300 text-[7.5px] font-bold tracking-widest uppercase",
    gap: "space-y-2",
    text: "text-[8px] leading-snug",
  },
  serif: {
    font: "font-serif",
    name: "text-center text-lg font-bold",
    headline: "text-center italic text-neutral-600",
    contacts: "text-center",
    heading: "border-b border-neutral-700 text-[9px] font-bold tracking-wide uppercase",
    gap: "space-y-3",
    text: "text-[9.5px]",
  },
  sidebar: {
    font: "font-sans",
    name: "text-base leading-tight font-bold text-slate-900",
    headline: "text-teal-800",
    contacts: "",
    heading: "text-[8px] font-bold tracking-widest text-teal-800 uppercase",
    gap: "space-y-3",
    text: "text-[9px]",
  },
  columns: {
    font: "font-sans",
    name: "text-xl font-extrabold tracking-tight",
    headline: "font-medium text-violet-700",
    contacts: "",
    heading: "text-[9px] font-bold tracking-wide text-violet-800 uppercase",
    gap: "space-y-3",
    text: "text-[9px]",
  },
};

const BULLETS = [
  "Led the move to a shared design system across 4 product teams",
  "Cut page load time 38% by splitting the bundle and caching fonts",
  "Mentored 3 engineers through their first on-call rotations",
];

/** Pick a template, watch the resume change: the Style tab on an application's page. */
export function TemplateDemo() {
  const [template, setTemplate] = useState<Template>("classic");
  const info = TEMPLATES.find((t) => t.id === template)!;
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      <div role="radiogroup" aria-label="Resume template" className="flex flex-wrap gap-1.5">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={template === t.id}
            onClick={() => setTemplate(t.id)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
              template === t.id ? "bg-ink text-on-ink" : "bg-wash text-ink/80 hover:text-ink"
            }`}
          >
            {t.label}
            {!t.ats && <IconAlertTriangle className="size-3.5 text-amber-500" aria-label="less ATS-friendly" />}
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-xl bg-wash p-4 sm:p-6">
        <Page template={template} />
      </div>

      <p
        className={`mt-4 flex items-start gap-1.5 text-sm ${info.ats ? "text-muted" : "text-amber-700 dark:text-amber-400"}`}
        aria-live="polite"
      >
        {info.ats ? (
          <>One column of plain text: applicant tracking systems read it as easily as Classic.</>
        ) : (
          <>
            <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            Columns can trip up applicant tracking systems. Anvil warns you, and suggests this look for resumes you hand
            to a person.
          </>
        )}
      </p>
    </div>
  );
}

/** A short resume drawn in the template: a small page, not the real renderer. */
function Page({ template }: { template: Template }) {
  const look = LOOK[template];
  const header = (
    <div>
      <p className={look.name}>Felipe Quijano</p>
      <p className={`text-[10px] ${look.headline}`}>Senior Frontend Engineer</p>
      {template === "sidebar" ? (
        <ul className="mt-2 space-y-0.5 text-[8px] text-slate-600">
          <li>Seattle, WA</li>
          <li>felipe@example.com</li>
          <li>github.com/fquijano</li>
        </ul>
      ) : (
        <p className={`mt-1 text-[8px] text-neutral-500 ${look.contacts}`}>Seattle, WA | felipe@example.com | github.com/fquijano</p>
      )}
    </div>
  );
  const summary = (
    <Block heading="Summary" look={look}>
      <p>Frontend engineer who builds fast, accessible interfaces and the systems behind them.</p>
    </Block>
  );
  const experience = (
    <Block heading="Experience" look={look}>
      <p className="flex justify-between gap-2">
        <span>
          <b>Staff Engineer</b>, Northwind Labs
        </span>
        <span className="shrink-0 text-neutral-500">2021 – Present</span>
      </p>
      <ul className="mt-0.5 list-disc space-y-0.5 pl-3">
        {BULLETS.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    </Block>
  );
  const skills = (
    <Block heading="Skills" look={look}>
      <p>
        <b>Languages:</b> TypeScript, CSS, SQL
      </p>
      <p>
        <b>Tools:</b> React, Next.js, Playwright
      </p>
    </Block>
  );
  const education = (
    <Block heading="Education" look={look}>
      <p>
        <b>BS Computer Science</b>, University of Washington
      </p>
    </Block>
  );

  return (
    // Paper stays white in dark mode: it's what the resume looks like.
    <div
      className={`mx-auto max-w-md overflow-hidden rounded-md bg-white text-neutral-900 shadow-md ring-1 ring-black/10 transition-all ${look.font} ${look.text}`}
    >
      {template === "sidebar" ? (
        <div className="grid grid-cols-[1fr_2fr]">
          <div className={`bg-slate-100 p-4 ${look.gap}`}>
            {header}
            {skills}
            {education}
          </div>
          <div className={`p-4 ${look.gap}`}>
            {summary}
            {experience}
          </div>
        </div>
      ) : template === "columns" ? (
        <div className="p-5">
          <div className="border-b-4 border-violet-700 pb-2">{header}</div>
          <div className="mt-3 grid grid-cols-[2fr_1fr] gap-3">
            <div className={look.gap}>
              {summary}
              {experience}
            </div>
            <div className={`border-l border-neutral-200 pl-3 ${look.gap}`}>
              {skills}
              {education}
            </div>
          </div>
        </div>
      ) : (
        <div className={`${template === "compact" ? "p-4" : "p-6"} ${look.gap}`}>
          {header}
          {summary}
          {experience}
          {skills}
          {education}
        </div>
      )}
    </div>
  );
}

function Block({ heading, look, children }: { heading: string; look: (typeof LOOK)[Template]; children: ReactNode }) {
  return (
    <section>
      <p className={`mb-1 ${look.heading}`}>{heading}</p>
      {children}
    </section>
  );
}
