import { createContext, useContext } from "react"

import type { CustomField, CustomSection, Experience, Profile, Project } from "~/lib/db/profile.server"
import { DEFAULT_RESUME_TEMPLATE, RESUME_TEMPLATE_INFO, type ResumeTemplate } from "~/lib/resume-templates"
import { cn } from "~/lib/utils"
import { skillsLabel } from "~/lib/resume-limits"
import { educationDetails } from "~/lib/education"
import { entryContext } from "~/lib/custom-entry-fields"

/** Each template's classes for the parts of the page that change between them. Keep in step with resume-pdf.tsx. */
/** The layout (one column or two) comes from RESUME_TEMPLATE_INFO. */
type Theme = {
  page: string
  header: string
  name: string
  headline: string
  contacts: string
  /** One contact per line, instead of a row joined by bars. */
  contactsStacked?: boolean
  section: string
  heading: string
  roles: string
  /** The narrow column, in the column layouts. */
  aside?: string
  /** The wide column, in the column layouts. */
  main?: string
}

const THEMES: Record<ResumeTemplate, Theme> = {
  classic: {
    page: "font-sans sm:text-[13px]",
    header: "text-center",
    name: "text-2xl font-bold tracking-tight",
    headline: "mt-0.5 text-sm text-neutral-700",
    contacts: "mt-1 text-xs text-neutral-600",
    section: "mt-5",
    heading: "mb-1.5 border-b border-neutral-300 pb-0.5 text-xs font-bold tracking-widest text-neutral-800 uppercase",
    roles: "space-y-4",
  },
  modern: {
    page: "font-sans sm:text-[13px]",
    header: "text-left",
    name: "text-3xl font-semibold tracking-tight text-sky-800",
    headline: "mt-1 text-base text-neutral-700",
    contacts: "mt-1.5 text-xs text-neutral-600",
    section: "mt-6",
    heading: "mb-2 border-b-2 border-sky-800/25 pb-0.5 text-sm font-semibold text-sky-800",
    roles: "space-y-5",
  },
  compact: {
    page: "font-sans text-[13px] leading-snug sm:py-7 sm:text-xs",
    header: "text-center",
    name: "text-xl font-bold tracking-tight",
    headline: "text-[13px] text-neutral-700",
    contacts: "mt-0.5 text-[11px] text-neutral-600",
    section: "mt-3",
    heading: "mb-1 border-b border-neutral-300 text-[11px] font-bold tracking-widest text-neutral-800 uppercase",
    roles: "space-y-2.5",
  },
  serif: {
    page: "font-serif sm:text-[13.5px]",
    header: "text-center",
    name: "text-2xl font-bold",
    headline: "mt-0.5 text-sm text-neutral-700 italic",
    contacts: "mt-1 text-xs text-neutral-700",
    section: "mt-5",
    heading: "mb-1.5 border-b border-neutral-700 pb-0.5 text-sm font-bold tracking-wide text-neutral-900 uppercase",
    roles: "space-y-4",
  },
  sidebar: {
    page: "overflow-hidden p-0 font-sans sm:p-0 sm:text-[13px]",
    header: "text-left",
    name: "text-2xl leading-tight font-bold text-slate-900",
    headline: "mt-1 text-sm text-teal-800",
    contacts: "mt-3 space-y-0.5 text-xs text-slate-700",
    contactsStacked: true,
    section: "mt-6",
    heading: "mb-2 text-xs font-bold tracking-widest text-teal-800 uppercase",
    roles: "space-y-4",
    aside: "bg-slate-100 px-4 py-8 sm:px-6 sm:py-10",
    main: "px-4 py-8 sm:px-8 sm:py-10 [&>section:first-child]:mt-0",
  },
  columns: {
    page: "font-sans sm:text-[13px]",
    header: "border-b-4 border-violet-700 pb-4 text-left",
    name: "text-3xl font-extrabold tracking-tight",
    headline: "mt-1 text-base font-medium text-violet-700",
    contacts: "mt-2 text-xs text-neutral-600",
    section: "mt-5",
    heading: "mb-2 text-sm font-bold tracking-wide text-violet-800 uppercase",
    roles: "space-y-4",
    main: "",
    aside: "border-l border-neutral-200 pl-5",
  },
}

const ThemeContext = createContext(THEMES[DEFAULT_RESUME_TEMPLATE])

/**
 * A resume drawn as a page, the way recruiters see it, in one of the templates
 * (resume-templates.ts).
 *
 * With `compareTo`, it marks what differs from that other resume: on the "after"
 * side what was added or reworded (green), on the "before" side what was removed
 * or reworded (red, struck through). Items are matched by their text; roles by
 * company and title, so reordering alone isn't marked.
 */
export function ResumePreview({
  profile,
  compareTo,
  side = "after",
  template = DEFAULT_RESUME_TEMPLATE,
  className,
}: {
  profile: Profile
  compareTo?: Profile
  side?: "before" | "after"
  template?: ResumeTemplate
  className?: string
}) {
  const theme = THEMES[template]
  const { layout } = RESUME_TEMPLATE_INFO[template]
  const diff = compareTo ? makeDiff(compareTo, side) : null
  const contacts = [
    profile.location,
    profile.email,
    profile.website,
    profile.linkedin,
    profile.github,
    ...(profile.customFields ?? []).map((f) => f.value),
  ].filter(Boolean)
  const education = profile.education ?? []

  // Each part on its own, so a template can place it in either column.
  const header = (
    <header className={theme.header}>
      <h2 className={theme.name}>{profile.name}</h2>
      {profile.headline && (
        <p className={theme.headline}>
          <Diffed diff={diff} value={profile.headline} other={compareTo?.headline} />
        </p>
      )}
      {contacts.length > 0 &&
        (theme.contactsStacked ? (
          <ul className={theme.contacts}>
            {contacts.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        ) : (
          <p className={theme.contacts}>{contacts.join("  |  ")}</p>
        ))}
    </header>
  )
  const summary = (
    <>
      {profile.summary && (
        <Section title="Summary">
          <p>
            <Diffed diff={diff} value={profile.summary} other={compareTo?.summary} />
          </p>
        </Section>
      )}
    </>
  )
  const skills = (
    <>
      {profile.skills.length > 0 && (
        <Section title="Skills">
          <ul className="space-y-0.5">
            {profile.skills.map((group, i) => (
              <li key={i}>
                <span className="font-semibold">
                  <Mark kind={diff?.label(group.label)}>{group.label}</Mark>:
                </span>{" "}
                {group.items.map((item, j) => (
                  <span key={j}>
                    {j > 0 && ", "}
                    <Mark kind={diff?.skill(item)}>{item}</Mark>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
  const experience = (
    <>
      {profile.experience.length > 0 && (
        <Section title="Experience">
          <div className={theme.roles}>
            {profile.experience.map((exp, i) => {
              const role = diff?.role(exp)
              return (
                <div key={i}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p>
                      <Mark kind={role?.missing}>
                        <span className="font-semibold">{exp.title}</span>, {exp.company}
                      </Mark>
                      {exp.location && <span className="text-neutral-600"> – {exp.location}</span>}
                    </p>
                    {(exp.start || exp.end) && (
                      <p className="text-xs text-neutral-600">{[exp.start, exp.end].filter(Boolean).join(" – ")}</p>
                    )}
                  </div>
                  {exp.bullets.length > 0 && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {exp.bullets.map((b, j) => (
                        <li key={j}>
                          <Mark kind={role?.bullet(b)}>{b}</Mark>
                        </li>
                      ))}
                    </ul>
                  )}
                  {exp.technologies && exp.technologies.length > 0 && (
                    <p className="mt-0.5 text-xs text-neutral-600 italic">
                      <span className="font-semibold">{skillsLabel(exp)}:</span>{" "}
                      {exp.technologies.map((t, j) => (
                        <span key={j}>
                          {j > 0 && ", "}
                          <Mark kind={role?.tech(t)}>{t}</Mark>
                        </span>
                      ))}
                    </p>
                  )}
                  <CustomFieldLines fields={exp.customFields} />
                </div>
              )
            })}
          </div>
        </Section>
      )}
    </>
  )
  const projects = (
    <>
      {profile.projects.length > 0 && !profile.projectsSection && (
        <Section title="Projects">
          <div className="space-y-2">
            {profile.projects.map((project, i) => {
              const p = diff?.project(project)
              return (
                <div key={i}>
                  <p>
                    <Mark kind={p?.missing}>
                      <span className="font-semibold">{project.name}</span>
                    </Mark>
                    {project.url && <span className="text-neutral-600"> | {project.url}</span>}
                  </p>
                  {project.description && (
                    <p>
                      <Mark kind={p?.description(project.description)}>{project.description}</Mark>
                    </p>
                  )}
                  {project.technologies && project.technologies.length > 0 && (
                    <p className="text-xs text-neutral-600 italic">
                      <span className="font-semibold">Technologies:</span>{" "}
                      {project.technologies.map((t, j) => (
                        <span key={j}>
                          {j > 0 && ", "}
                          <Mark kind={p?.tech(t)}>{t}</Mark>
                        </span>
                      ))}
                    </p>
                  )}
                  <CustomFieldLines fields={project.customFields} />
                </div>
              )
            })}
          </div>
        </Section>
      )}
    </>
  )
  const custom = (
    <>
      {(profile.customSections ?? [])
        .filter((section) => section.entries.length > 0 && !section.hidden)
        .map((section) => {
          const c = diff?.custom(section)
          return (
            <Section key={section.id} title={section.title}>
              <div className="space-y-2">
                {section.entries.map((entry, i) => (
                  <div key={i}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <p>
                        <Mark kind={c?.entry(entry.title)}>
                          <span className="font-semibold">{entry.title}</span>
                        </Mark>
                        {entryContext(entry) && <span className="text-neutral-600"> – {entryContext(entry)}</span>}
                        {entry.url && <span className="text-neutral-600"> | {entry.url}</span>}
                      </p>
                      {entry.date && <p className="text-xs text-neutral-600">{entry.date}</p>}
                    </div>
                    {entry.description && (
                      <p>
                        <Mark kind={c?.description(entry.description)}>{entry.description}</Mark>
                      </p>
                    )}
                    {entry.technologies && entry.technologies.length > 0 && (
                      <p className="text-xs text-neutral-600 italic">
                        <span className="font-semibold">Technologies:</span> {entry.technologies.join(", ")}
                      </p>
                    )}
                    <CustomFieldLines fields={entry.customFields} />
                  </div>
                ))}
              </div>
            </Section>
          )
        })}
    </>
  )
  const educationSection = (
    <>
      {education.length > 0 && (
        <Section title="Education">
          <ul className="space-y-1">
            {education.map((ed, i) => (
              <li key={i}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <p>
                    <Mark kind={diff?.education(ed.institution)}>
                      <span className="font-semibold">{ed.degree ?? ed.institution}</span>
                      {ed.degree && `, ${ed.institution}`}
                    </Mark>
                    {ed.location && <span className="text-neutral-600"> – {ed.location}</span>}
                  </p>
                  {ed.date && <p className="text-xs text-neutral-600">{ed.date}</p>}
                </div>
                {educationDetails(ed).map((line) => (
                  <p key={line} className="text-neutral-700">
                    {line}
                  </p>
                ))}
                {ed.customFields?.map((f, j) => (
                  <p key={j} className="text-neutral-700">
                    {f.label}: {f.value}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )

  return (
    <ThemeContext.Provider value={theme}>
      <article
        className={cn(
          // Paper stays white in dark mode: this is what the resume looks like.
          "rounded-lg bg-white px-4 py-8 text-sm leading-relaxed break-words text-neutral-900 shadow-sm ring-1 ring-black/10 sm:px-10 sm:py-10",
          theme.page,
          className,
        )}
      >
        {layout === "sidebar" ? (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <aside className={theme.aside}>
              {header}
              {skills}
              {educationSection}
            </aside>
            <div className={theme.main}>
              {summary}
              {experience}
              {projects}
              {custom}
            </div>
          </div>
        ) : layout === "columns" ? (
          <>
            {header}
            <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-5">
              <div className={theme.main}>
                {summary}
                {experience}
                {projects}
              </div>
              <aside className={theme.aside}>
                {skills}
                {educationSection}
                {custom}
              </aside>
            </div>
          </>
        ) : (
          <>
            {header}
            {summary}
            {skills}
            {experience}
            {projects}
            {custom}
            {educationSection}
          </>
        )}
      </article>
    </ThemeContext.Provider>
  )
}

/** What the green and red marks mean, for a before/after comparison. */
export function DiffLegend() {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="inline-block size-3 rounded-sm bg-emerald-200 ring-1 ring-emerald-400" aria-hidden />
        Added or reworded in the tailored resume
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block size-3 rounded-sm bg-red-200 ring-1 ring-red-400" aria-hidden />
        Left out or reworded from your resume
      </span>
    </p>
  )
}

/** An entry's custom fields, one "Label: value" line each, styled like its Technologies line. */
function CustomFieldLines({ fields }: { fields?: CustomField[] }) {
  if (!fields?.length) return null
  return (
    <>
      {fields.map((f, i) => (
        <p key={i} className="text-xs text-neutral-600 italic">
          <span className="font-semibold">{f.label}:</span> {f.value}
        </p>
      ))}
    </>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useContext(ThemeContext)
  return (
    <section className={theme.section}>
      <h3 className={theme.heading}>{title}</h3>
      {children}
    </section>
  )
}

type MarkKind = "added" | "removed" | undefined

function Mark({ kind, children }: { kind: MarkKind; children: React.ReactNode }) {
  if (!kind) return <>{children}</>
  return (
    <mark
      className={cn(
        "rounded-sm px-0.5 text-inherit [box-decoration-break:clone]",
        kind === "added" ? "bg-emerald-100" : "bg-red-100 line-through decoration-red-400",
      )}
    >
      <span className="sr-only">{kind === "added" ? "Added: " : "Removed: "}</span>
      {children}
    </mark>
  )
}

function Diffed({
  diff,
  value,
  other,
}: {
  diff: Diff | null
  value: string
  other: string | undefined
}) {
  return <Mark kind={diff && norm(value) !== norm(other ?? "") ? diff.kind : undefined}>{value}</Mark>
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ")

type Diff = ReturnType<typeof makeDiff>

/** Lookups against the other resume: each returns a mark when the item isn't there. */
function makeDiff(other: Profile, side: "before" | "after") {
  const kind: MarkKind = side === "after" ? "added" : "removed"
  const has = (values: string[]) => {
    const set = new Set(values.map(norm))
    return (value: string): MarkKind => (set.has(norm(value)) ? undefined : kind)
  }
  const roleKey = (e: Experience) => norm(`${e.company}|${e.title}`)
  const roles = new Map(other.experience.map((e) => [roleKey(e), e]))
  const projects = new Map(other.projects.map((p) => [norm(p.name), p]))
  const sections = new Map((other.customSections ?? []).map((s) => [norm(s.title), s]))

  return {
    kind,
    label: has(other.skills.map((g) => g.label)),
    skill: has(other.skills.flatMap((g) => g.items)),
    education: has((other.education ?? []).map((e) => e.institution)),
    role(exp: Experience) {
      const match = roles.get(roleKey(exp))
      return {
        missing: match ? undefined : kind,
        bullet: match ? has(match.bullets) : () => kind,
        tech: match ? has(match.technologies ?? []) : () => kind,
      }
    },
    project(project: Project) {
      const match = projects.get(norm(project.name))
      return {
        missing: match ? undefined : kind,
        description: match ? has(match.description ? [match.description] : []) : () => kind,
        tech: match ? has(match.technologies ?? []) : () => kind,
      }
    },
    /** A section the user added, matched by its heading; its entries by title. */
    custom(section: CustomSection) {
      const entries = sections.get(norm(section.title))?.entries ?? []
      return {
        entry: has(entries.map((e) => e.title)),
        description: has(entries.flatMap((e) => (e.description ? [e.description] : []))),
      }
    },
  }
}
