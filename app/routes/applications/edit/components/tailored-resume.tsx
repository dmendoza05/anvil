import { useEffect, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconPencil, IconPlus, IconSettings } from "@tabler/icons-react"

import { AddSectionDialog } from "~/components/add-section-dialog"
import { AgentText } from "~/components/agent-text"
import { CloseGuardProvider, useCloseGuard, useCloseGuardDirty } from "~/components/close-guard"
import { CollapsibleSection } from "~/components/collapsible-section"
import { CustomFieldsInput } from "~/components/custom-fields"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import {
  AddButton,
  applySection,
  Field,
  ProfileSectionFields,
  Row,
  useProfileDraft,
  type ProfileSection,
} from "~/components/profile-editor"
import { ResumePreviewPanel } from "~/components/resume-preview/resume-preview-panel"
import {
  ContactDetails,
  CustomEntryList,
  EducationList,
  ExperienceList,
  OverviewSection,
  ProjectList,
} from "~/components/resume-section/resume-overview"
import { HideSectionButton } from "~/components/resume-section/section-visibility"
import { SectionFindings } from "~/components/section-findings"
import { Button } from "~/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import type { CustomEntry, CustomField, CustomSection, Profile } from "~/lib/db/profile.server"
import type { Finding } from "~/lib/resume-check"
import type { ResumeTemplate } from "~/lib/resume-templates"
import { findingsIn, type FindingSection } from "~/routes/resume/components/resume-findings"

/** What the application page's action answers a save of the tailored resume with. */
type SaveResult = {
  saved?: "resume" | "details"
  error?: string
  errorFor?: "resume" | "details"
}

/**
 * An application's tailored resume, laid out like the Resume page: a card per section with its
 * findings, and the preview beside them (the check's summary banner is on the Insights sub-tab). Every change saves this
 * application's copy right away (the page's action, as a whole resume); the user's own resume
 * stays as it is. Edit and Manage open a popup with that section's fields; a section's add button
 * opens the same popup with a new, empty entry at the end.
 */
export function TailoredResume({
  applicationId,
  company,
  resume,
  findings,
  template,
}: {
  applicationId: number
  company: string
  resume: Profile
  findings: Finding[]
  /** The look its preview is drawn and downloaded in (the Style sub-tab). */
  template: ResumeTemplate
}) {
  const education = resume.education ?? []
  const alertFor = (section: FindingSection) => <SectionFindings findings={findingsIn(findings, section)} />
  const dialog = { resume, company }

  return (
    <div className="grid grid-cols-1 items-start gap-8 xl:h-full xl:grid-cols-2">
      <div className="flex flex-col gap-4 xl:h-full xl:overflow-y-auto xl:pr-3">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-3">
          <AddSectionDialog
            taken={(resume.customSections ?? []).map((s) => s.title)}
            projectsRemoved={resume.projectsSection === "removed"}
            action={`/applications/${applicationId}/edit`}
            afterAdd="Add its entries with Manage once it's added."
            description={`A heading of your own, like Certifications or Volunteering, on the resume for ${company} only.`}
          />
          <p className="text-sm text-muted-foreground">
            Certifications, awards, volunteering: add a section to this job's resume.
          </p>
        </div>

        <CollapsibleSection
          id="contact"
          title="Contact Information"
          alert={alertFor("Basics")}
          actions={<SectionDialog {...dialog} section="basics" title="Contact information" trigger={<EditButton />} />}
        >
          <ContactDetails profile={resume} />
        </CollapsibleSection>

        <CollapsibleSection
          id="summary"
          title="Summary"
          actions={
            <SectionDialog
              {...dialog}
              section="summary"
              title="Summary"
              trigger={<EditButton add={!resume.summary} />}
            />
          }
        >
          {resume.summary ? (
            <AgentText
              text={resume.summary}
              what={`the summary on my tailored resume for ${company}`}
              render={<p className="leading-relaxed" />}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing here yet.</p>
          )}
        </CollapsibleSection>

        <OverviewSection
          id="skills"
          title="Skills"
          count={resume.skills.length}
          noun="group"
          alert={alertFor("Skills")}
          add={
            <SectionDialog
              {...dialog}
              section="skills"
              title="Skills"
              adding
              trigger={<AddEntryButton>Add skill group</AddEntryButton>}
            />
          }
          manage={
            <SectionDialog {...dialog} section="skills" title="Skills" trigger={<ManageButton section="Skills" />} />
          }
        >
          <dl className="flex flex-col gap-2 text-sm">
            {resume.skills.map((group, i) => (
              <div key={i}>
                <dt className="inline font-medium">{group.label}: </dt>
                <dd className="inline text-muted-foreground">{group.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </OverviewSection>

        <OverviewSection
          id="experience"
          title="Work History"
          count={resume.experience.length}
          noun="position"
          alert={alertFor("Work History")}
          add={
            <SectionDialog
              {...dialog}
              section="experience"
              title="Work history"
              adding
              trigger={<AddEntryButton>Add work history</AddEntryButton>}
            />
          }
          manage={
            <SectionDialog
              {...dialog}
              section="experience"
              title="Work history"
              trigger={<ManageButton section="Work History" />}
            />
          }
        >
          <ExperienceList experience={resume.experience} />
        </OverviewSection>

        {/* Removed: off this resume until it's added back from Add section. */}
        {resume.projectsSection !== "removed" && (
          <OverviewSection
            id="projects"
            title="Projects"
            count={resume.projects.length}
            noun="project"
            alert={alertFor("Projects")}
            empty="Optional. With no projects, this section is left off the resume."
            hidden={resume.projectsSection === "hidden"}
            add={
              <SectionDialog
                {...dialog}
                section="projects"
                title="Projects"
                adding
                trigger={<AddEntryButton>Add project</AddEntryButton>}
              />
            }
            visibility={
              <HideSectionButton
                title="Projects"
                hidden={resume.projectsSection === "hidden"}
                empty={resume.projects.length === 0}
                fields={{ section: "projects" }}
              />
            }
            manage={
              <SectionDialog
                {...dialog}
                section="projects"
                title="Projects"
                trigger={<ManageButton section="Projects" />}
              />
            }
          >
            <ProjectList projects={resume.projects} />
          </OverviewSection>
        )}

        {(resume.customSections ?? []).map((section) => (
          <OverviewSection
            key={section.id}
            id={`section-${section.id}`}
            title={section.title}
            count={section.entries.length}
            noun="entry"
            nouns="entries"
            empty="No entries yet. With none, this section is left off the resume."
            hidden={Boolean(section.hidden)}
            add={
              <CustomSectionDialog
                {...dialog}
                section={section}
                adding
                trigger={<AddEntryButton>Add entry</AddEntryButton>}
              />
            }
            visibility={
              <HideSectionButton
                title={section.title}
                hidden={Boolean(section.hidden)}
                empty={section.entries.length === 0}
                fields={{ section: section.id }}
              />
            }
            manage={
              <CustomSectionDialog {...dialog} section={section} trigger={<ManageButton section={section.title} />} />
            }
          >
            <CustomEntryList entries={section.entries} />
          </OverviewSection>
        ))}

        <OverviewSection
          id="education"
          title="Education"
          count={education.length}
          noun="school"
          alert={alertFor("Education")}
          add={
            <SectionDialog
              {...dialog}
              section="education"
              title="Education"
              adding
              trigger={<AddEntryButton>Add school</AddEntryButton>}
            />
          }
          manage={
            <SectionDialog
              {...dialog}
              section="education"
              title="Education"
              trigger={<ManageButton section="Education" />}
            />
          }
        >
          <EducationList education={education} />
        </OverviewSection>
      </div>

      <ResumePreviewPanel
        profile={resume}
        title="Preview"
        note={`The resume for ${company}. Each change you make here saves to it; your resume stays as it is.`}
        company={company}
        template={template}
        fill
        collapsible
      />
    </div>
  )
}

function EditButton({ add = false, ...props }: { add?: boolean } & React.ComponentProps<typeof Button>) {
  return (
    <Button variant="outline" size="sm" {...props}>
      <IconPencil />
      {add ? "Add" : "Edit"}
    </Button>
  )
}

function AddEntryButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="outline" size="sm" {...props}>
      <IconPlus />
      {children}
    </Button>
  )
}

function ManageButton({ section, ...props }: { section: string } & React.ComponentProps<typeof Button>) {
  return (
    <Button variant="outline" size="sm" {...props}>
      <IconSettings />
      Manage {section.toLowerCase()}
    </Button>
  )
}

/** An empty entry of each list section, added at the end when the popup opens to add one. */
const BLANK: Partial<Profile> = {
  skills: [{ label: "", items: [] }],
  experience: [{ company: "", title: "", bullets: [] }],
  projects: [{ name: "" }],
  education: [{ institution: "" }],
}

/**
 * A popup with one section's fields (from the resume form), saving the tailored resume with that
 * section changed. Header and footer stay in view; the fields scroll. With `adding`, it opens
 * with a new, empty entry at the end, scrolled to.
 */
function SectionDialog({
  resume,
  company,
  section,
  title,
  adding = false,
  trigger,
}: {
  resume: Profile
  company: string
  section: ProfileSection
  title: string
  adding?: boolean
  trigger: React.ReactElement
}) {
  const fetcher = useFetcher<SaveResult>()
  const { open, guard, round } = useSaveDialog(fetcher)

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger render={trigger} />
      <PinnedDialogContent className="sm:max-w-2xl" {...guard.contentProps}>
        <PinnedDialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>On the resume for {company} only. Your resume stays as it is.</DialogDescription>
        </PinnedDialogHeader>
        <CloseGuardProvider guard={guard}>
          <SectionForm key={round} resume={resume} section={section} adding={adding} fetcher={fetcher} />
        </CloseGuardProvider>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}

/**
 * The open state and close guard of a popup that saves the tailored resume: it closes once the
 * save goes through, and starts over (a new `round`) each time it opens.
 */
function useSaveDialog(fetcher: ReturnType<typeof useFetcher<SaveResult>>) {
  const [open, setOpen] = useState(false)
  const [round, setRound] = useState(0)
  const saving = fetcher.state !== "idle"
  const guard = useCloseGuard({
    open,
    busy: saving,
    onOpenChange: (next: boolean) => {
      if (next) {
        fetcher.reset()
        setRound((n) => n + 1)
      }
      setOpen(next)
    },
  })
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.saved === "resume") setOpen(false)
  }, [fetcher.state, fetcher.data])
  return { open, guard, round }
}

/** Saves `profile` as the application's tailored resume, through the page's action. */
function submitResume(fetcher: ReturnType<typeof useFetcher<SaveResult>>, profile: Profile) {
  fetcher.submit({ profile: JSON.stringify(profile) }, { method: "post" })
}

/** Counts any change to the draft (adding or removing a row fires no input event) as unsaved work. */
function useDirtyOnChange(value: unknown) {
  const markDirty = useCloseGuardDirty()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else markDirty()
  }, [value, markDirty])
}

/** Scrolls the popup to the new entry at the end and focuses its first field. */
function useRevealLast(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    if (!active) return
    const rows = ref.current?.querySelectorAll("fieldset")
    const last = rows?.[rows.length - 1]
    last?.scrollIntoView({ block: "start" })
    last?.querySelector<HTMLElement>("input, textarea")?.focus()
    // Once, when the popup opens.
  }, [])
}

function SectionForm({
  resume,
  section,
  adding,
  fetcher,
}: {
  resume: Profile
  section: ProfileSection
  adding: boolean
  fetcher: ReturnType<typeof useFetcher<SaveResult>>
}) {
  const key = section as keyof typeof BLANK
  const listed = adding && BLANK[key] ? ((resume[key] as unknown[] | undefined) ?? []) : []
  // An empty list already opens with one empty entry.
  const start = adding && listed.length > 0 ? { ...resume, [key]: [...listed, ...(BLANK[key] as unknown[])] } : resume
  const editor = useProfileDraft(start)
  useDirtyOnChange(editor.draft)
  const bodyRef = useRef<HTMLDivElement>(null)
  useRevealLast(bodyRef, adding && listed.length > 0)
  const saving = fetcher.state !== "idle"
  const error = fetcher.state === "idle" && fetcher.data?.errorFor === "resume" ? fetcher.data.error : undefined

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        submitResume(fetcher, applySection(resume, section, editor.profile()))
      }}
    >
      <PinnedDialogBody>
        {/* The body keeps its own ref (it tracks the scroll): this one finds the new entry. */}
        <div ref={bodyRef} className="contents">
          <ProfileSectionFields section={section} editor={editor} />
        </div>
      </PinnedDialogBody>
      <PinnedDialogFooter
        notice={
          error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )
        }
      >
        <DialogClose render={<Button type="button" variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </PinnedDialogFooter>
    </form>
  )
}

type EntryDraft = {
  title: string
  subtitle: string
  date: string
  location: string
  url: string
  description: string
  technologies: string
  customFields: CustomField[]
}

const emptyEntry: EntryDraft = {
  title: "",
  subtitle: "",
  date: "",
  location: "",
  url: "",
  description: "",
  technologies: "",
  customFields: [],
}

function toEntryDraft(entry: CustomEntry): EntryDraft {
  return {
    title: entry.title,
    subtitle: entry.subtitle ?? "",
    date: entry.date ?? "",
    location: entry.location ?? "",
    url: entry.url ?? "",
    description: entry.description ?? "",
    technologies: (entry.technologies ?? []).join(", "),
    customFields: entry.customFields ?? [],
  }
}

function fromEntryDraft(d: EntryDraft): CustomEntry {
  const opt = (v: string) => v.trim() || undefined
  const technologies = d.technologies
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const customFields = d.customFields
    .map((f) => ({ label: f.label.trim(), value: f.value.trim() }))
    .filter((f) => f.label || f.value)
  return {
    title: d.title.trim(),
    subtitle: opt(d.subtitle),
    date: opt(d.date),
    location: opt(d.location),
    url: opt(d.url),
    description: opt(d.description),
    ...(technologies.length && { technologies }),
    ...(customFields.length && { customFields }),
  }
}

const isBlankEntry = (d: EntryDraft) =>
  Object.values(d).every((v) => (typeof v === "string" ? !v.trim() : v.length === 0))

/** A popup for one of the user's own sections on the tailored resume: its name and its entries. */
function CustomSectionDialog({
  resume,
  company,
  section,
  adding = false,
  trigger,
}: {
  resume: Profile
  company: string
  section: CustomSection
  adding?: boolean
  trigger: React.ReactElement
}) {
  const fetcher = useFetcher<SaveResult>()
  const { open, guard, round } = useSaveDialog(fetcher)

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger render={trigger} />
      <PinnedDialogContent className="sm:max-w-2xl" {...guard.contentProps}>
        <PinnedDialogHeader>
          <DialogTitle>{section.title}</DialogTitle>
          <DialogDescription>On the resume for {company} only. Your resume stays as it is.</DialogDescription>
        </PinnedDialogHeader>
        <CloseGuardProvider guard={guard}>
          <CustomSectionForm key={round} resume={resume} section={section} adding={adding} fetcher={fetcher} />
        </CloseGuardProvider>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}

function CustomSectionForm({
  resume,
  section,
  adding,
  fetcher,
}: {
  resume: Profile
  section: CustomSection
  adding: boolean
  fetcher: ReturnType<typeof useFetcher<SaveResult>>
}) {
  const [title, setTitle] = useState(section.title)
  const [entries, setEntries] = useState<EntryDraft[]>(() => {
    const drafts = section.entries.map(toEntryDraft)
    return adding || drafts.length === 0 ? [...drafts, emptyEntry] : drafts
  })
  useDirtyOnChange(entries)
  const bodyRef = useRef<HTMLDivElement>(null)
  useRevealLast(bodyRef, adding && section.entries.length > 0)
  const saving = fetcher.state !== "idle"
  const error = fetcher.state === "idle" && fetcher.data?.errorFor === "resume" ? fetcher.data.error : undefined
  const update = (index: number, patch: Partial<EntryDraft>) =>
    setEntries((now) => now.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)))

  const save = () => {
    const next: CustomSection = {
      ...section,
      title: title.trim(),
      entries: entries.filter((e) => !isBlankEntry(e)).map(fromEntryDraft),
    }
    submitResume(fetcher, {
      ...resume,
      customSections: (resume.customSections ?? []).map((s) => (s.id === section.id ? next : s)),
    })
  }

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <PinnedDialogBody>
        <div ref={bodyRef} className="contents">
          <Field label="Section name" required>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          {entries.map((entry, i) => (
            <Row key={i} label={`Entry ${i + 1}`} onRemove={() => setEntries((now) => now.filter((_, j) => j !== i))}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name">
                  <Input
                    value={entry.title}
                    onChange={(e) => update(i, { title: e.target.value })}
                    placeholder="AWS Certified Solutions Architect"
                  />
                </Field>
                <Field label="Subtitle" hint="Issuer or organization">
                  <Input
                    value={entry.subtitle}
                    onChange={(e) => update(i, { subtitle: e.target.value })}
                    placeholder="Amazon Web Services"
                  />
                </Field>
                <Field label="Date">
                  <Input
                    value={entry.date}
                    onChange={(e) => update(i, { date: e.target.value })}
                    placeholder="May 2024"
                  />
                </Field>
                <Field label="Location">
                  <Input value={entry.location} onChange={(e) => update(i, { location: e.target.value })} />
                </Field>
                <Field label="Link">
                  <Input
                    value={entry.url}
                    onChange={(e) => update(i, { url: e.target.value })}
                    placeholder="https://…"
                  />
                </Field>
                <Field label="Technologies" hint="Separate with commas">
                  <Input value={entry.technologies} onChange={(e) => update(i, { technologies: e.target.value })} />
                </Field>
              </div>
              <Field label="Description">
                <Textarea
                  rows={2}
                  value={entry.description}
                  onChange={(e) => update(i, { description: e.target.value })}
                />
              </Field>
              <CustomFieldsInput
                post={false}
                value={entry.customFields}
                onChange={(customFields) => update(i, { customFields })}
              />
            </Row>
          ))}
          <AddButton onClick={() => setEntries((now) => [...now, emptyEntry])}>Add entry</AddButton>
        </div>
      </PinnedDialogBody>
      <PinnedDialogFooter
        notice={
          error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )
        }
      >
        <DialogClose render={<Button type="button" variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit" disabled={saving || !title.trim()}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </PinnedDialogFooter>
    </form>
  )
}
