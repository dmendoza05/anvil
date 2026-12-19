import { CollapsibleSection } from "~/components/collapsible-section"
import { HiddenBadge } from "~/components/resume-section/section-visibility"
import { count as plural } from "~/components/resume-section/section-page"
import { entryContext } from "~/lib/custom-entry-fields"
import type { CustomEntry, Education, Experience, Profile, Project } from "~/lib/db/profile.server"
import { educationDetails } from "~/lib/education"
import { skillsLabel } from "~/lib/resume-limits"

// The resume laid out as sections, as the Resume page shows it: shared with an application's
// Resume tab, which shows its tailored copy the same way. Each page brings its own buttons
// (where an entry is added, what Manage opens), since each saves to its own resume.

/**
 * One section of the resume in its collapsible card: a count next to the title, its buttons at
 * the end of the heading, and while it's empty a line saying so with its add button.
 */
export function OverviewSection({
  id,
  title,
  count,
  noun,
  nouns,
  add,
  manage,
  empty = "Nothing here yet.",
  hidden = false,
  visibility,
  alert,
  children,
}: {
  id: string
  title: string
  /** How many entries it has, shown next to the title as "3 positions". */
  count: number
  /** What one entry is called: "position". */
  noun: string
  /** What more than one are called, when it isn't `noun` + "s": "entries". */
  nouns?: string
  /** A button that adds an entry in place: shown in the heading, or in the section while it's empty. */
  add?: React.ReactNode
  /** The button that edits the whole section: a link to its page, or a popup. */
  manage?: React.ReactNode
  /** What the section says while it's empty: "Nothing here yet." unless given. */
  empty?: string
  /** Left off the resume: marked, and its entries dimmed. */
  hidden?: boolean
  /** Its Hide / Show button, for the sections that can be hidden. */
  visibility?: React.ReactNode
  /** The resume check's findings for the section, at the top of its content. */
  alert?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <CollapsibleSection
      id={id}
      title={title}
      alert={alert}
      meta={
        (count > 0 || hidden) && (
          <span className="inline-flex items-center gap-2">
            {count > 0 && plural(count, noun, nouns)}
            {hidden && <HiddenBadge />}
          </span>
        )
      }
      actions={
        <>
          {/* With no entries yet, the add button sits in the empty section instead. */}
          {count > 0 && add}
          {visibility}
          {manage}
        </>
      }
    >
      {count === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">{empty}</p>
          {add && <div className="flex flex-wrap gap-2">{add}</div>}
        </div>
      ) : hidden ? (
        <div className="opacity-60">{children}</div>
      ) : (
        children
      )}
    </CollapsibleSection>
  )
}

/** The name, headline and contact details. */
export function ContactDetails({ profile }: { profile: Profile }) {
  const fields: { label: string; value: string }[] = [
    ...CONTACT_FIELDS.flatMap(([label, key]) => (profile[key] ? [{ label, value: profile[key] }] : [])),
    ...(profile.customFields ?? []),
  ]
  return (
    <div className="flex flex-col gap-3">
      <div className="min-w-0">
        <p className="text-2xl font-semibold">{profile.name}</p>
        {profile.headline && <p className="text-muted-foreground">{profile.headline}</p>}
      </div>
      {fields.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          {fields.map(({ label, value }, i) => (
            <div key={i} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

const CONTACT_FIELDS = [
  ["Location", "location"],
  ["Email", "email"],
  ["Website", "website"],
  ["LinkedIn", "linkedin"],
  ["GitHub", "github"],
] as const

export function ExperienceList({ experience }: { experience: Experience[] }) {
  return (
    <ul className="flex flex-col gap-6">
      {experience.map((exp, i) => (
        <li key={i}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p>
              <span className="font-medium">{exp.title}</span>, {exp.company}
              {exp.location && <span className="text-muted-foreground"> – {exp.location}</span>}
            </p>
            {(exp.start || exp.end) && (
              <p className="text-sm text-muted-foreground">{[exp.start, exp.end].filter(Boolean).join(" – ")}</p>
            )}
          </div>
          {exp.bullets.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {exp.bullets.map((b, j) => (
                <li key={j}>{b}</li>
              ))}
            </ul>
          )}
          {exp.technologies && exp.technologies.length > 0 && (
            <p className="mt-1.5 text-xs text-muted-foreground italic">
              <span className="font-semibold">{skillsLabel(exp)}:</span> {exp.technologies.join(", ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

export function ProjectList({ projects }: { projects: Project[] }) {
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {projects.map((project, i) => (
        <li key={i}>
          <p className="font-medium break-words">
            {project.name}
            {project.url && <span className="font-normal text-muted-foreground"> | {project.url}</span>}
          </p>
          {project.description && <p className="text-muted-foreground">{project.description}</p>}
          {project.technologies && project.technologies.length > 0 && (
            <p className="text-xs text-muted-foreground italic">
              <span className="font-semibold">Technologies:</span> {project.technologies.join(", ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

export function CustomEntryList({ entries }: { entries: CustomEntry[] }) {
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {entries.map((entry, i) => (
        <li key={i}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="font-medium break-words">
              {entry.title}
              {entryContext(entry) && <span className="font-normal text-muted-foreground"> – {entryContext(entry)}</span>}
              {entry.url && <span className="font-normal text-muted-foreground"> | {entry.url}</span>}
            </p>
            {entry.date && <p className="text-muted-foreground">{entry.date}</p>}
          </div>
          {entry.description && <p className="text-muted-foreground">{entry.description}</p>}
          {entry.technologies && entry.technologies.length > 0 && (
            <p className="text-xs text-muted-foreground italic">
              <span className="font-semibold">Technologies:</span> {entry.technologies.join(", ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

export function EducationList({ education }: { education: Education[] }) {
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {education.map((ed, i) => (
        <li key={i}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p>
              <span className="font-medium">{ed.degree ?? ed.institution}</span>
              {ed.degree && `, ${ed.institution}`}
              {ed.location && <span className="text-muted-foreground"> – {ed.location}</span>}
            </p>
            {ed.date && <p className="text-muted-foreground">{ed.date}</p>}
          </div>
          {educationDetails(ed).map((line) => (
            <p key={line} className="text-muted-foreground">
              {line}
            </p>
          ))}
        </li>
      ))}
    </ul>
  )
}
