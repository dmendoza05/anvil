import { useState } from "react"
import { data, Form, redirect, useNavigation } from "react-router"
import type { Route } from "./+types/route"
import { IconFileUpload, IconPencil, IconWorld } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell/app-shell"
import { ClaudeImportHint } from "~/routes/resume/components/claude-import-hint"
import { SkillsTable } from "~/routes/resume/components/skills-table"
import { SummarySection } from "~/routes/resume/components/summary-section"
import { AboutYouSection } from "~/routes/resume/components/about-you-section"
import { ContactForm, ContactSection } from "~/routes/resume/components/contact-section"
import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"
import { ManageButton } from "~/routes/resume/components/manage-button"
import { AddWorkHistoryDialog } from "~/components/add-work-history/add-work-history-dialog"
import { AddSectionDialog } from "~/components/add-section-dialog"
import { AddEducationDialog } from "~/routes/resume/components/add-education-dialog"
import { AddCustomEntryDialog } from "~/routes/resume/components/add-custom-entry-dialog"
import { entryContext } from "~/lib/custom-entry-fields"
import { educationDetails } from "~/lib/education"
import { HiddenBadge, HideSectionButton } from "~/components/resume-section/section-visibility"
import { count as plural } from "~/components/resume-section/section-page"
import { findingsIn, ResumeFindingsBanner, SectionFindings, type FindingSection } from "~/routes/resume/components/resume-findings"
import { ResumePreviewPanel } from "~/components/resume-preview/resume-preview-panel"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import {
  addCustomSection,
  restoreProjectsSection,
  setCustomSectionHidden,
  setProjectsHidden,
  addSkillGroup,
  addSkillToGroup,
  moveSkillTo,
  clearResumeImport,
  getAboutYou,
  getProfile,
  getResumeImport,
  listRatedSkills,
  saveAboutYou,
  saveContact,
  saveResumeImport,
  saveSummary,
  ValidationError,
} from "~/lib/db/index.server"
import { extractTextFromFile, extractTextFromUrl } from "~/lib/import/extract.server"
import { checkResume, type Finding } from "~/lib/resume-check"
import type { AboutYou } from "~/lib/cover-letter"
import { detectBasics } from "~/lib/import/detect"
import { ACCEPTED_FILE_TYPES, MAX_UPLOAD_BYTES } from "~/lib/import/limits"
import { skillsLabel } from "~/lib/resume-limits"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Resume · Anvil" }]
}

export function loader() {
  const resumeImport = getResumeImport()
  const profile = getProfile()
  return {
    profile,
    skills: profile ? listRatedSkills() : [],
    aboutYou: profile ? getAboutYou() : null,
    findings: profile ? checkResume(profile) : [],
    pendingImport: resumeImport && {
      source: resumeImport.source,
      sourceName: resumeImport.sourceName,
      // The text is only for setting up a profile by hand; once there is one it stays on the server.
      text: profile ? null : resumeImport.text,
    },
    // Setting up by hand starts from whatever we could detect in an imported resume.
    detected: !profile && resumeImport ? detectBasics(resumeImport.text) : {},
  }
}

type Intent =
  | "upload"
  | "url"
  | "discard-import"
  | "diagnose"
  | "contact"
  | "summary"
  | "add-skill-group"
  | "add-skill"
  | "move-skill-to"
  | "add-section"
  | "hide-section"
  | "show-section"
  | "about-you"

export async function action({ request }: Route.ActionArgs) {
  // Reject oversized uploads before reading the body.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return data({ intent: "upload" as Intent, error: "Files can be at most 5 MB." }, { status: 413 })
  }
  const form = await request.formData()
  const intent = form.get("intent") as Intent

  try {
    switch (intent) {
      case "upload": {
        const file = form.get("resume")
        if (!(file instanceof File) || !file.name) throw new ValidationError("Choose a file to upload.")
        const text = await extractTextFromFile(file)
        saveResumeImport({ source: "file", sourceName: file.name, text })
        return { intent, error: null }
      }
      case "url": {
        const { url, text } = await extractTextFromUrl(String(form.get("url") ?? ""))
        saveResumeImport({ source: "url", sourceName: url, text })
        return { intent, error: null }
      }
      case "discard-import":
        clearResumeImport()
        return { intent, error: null }
      case "contact":
        saveContact(form)
        return { intent, error: null }
      case "summary":
        saveSummary(form)
        return { intent, error: null }
      case "add-skill-group": {
        // The popup can add the group's first skill along with it. Check the
        // skill first, so a bad one doesn't leave the group added without it.
        const skill = form.get("skill")
        if (skill !== null && (typeof skill !== "string" || !skill.trim() || skill.trim().length > 200))
          throw new ValidationError("Give the skill a name of up to 200 characters.")
        addSkillGroup(form.get("group"))
        if (skill !== null) addSkillToGroup(form.get("group"), skill)
        return { intent, error: null }
      }
      case "add-skill":
        addSkillToGroup(form.get("group"), form.get("skill"))
        return { intent, error: null }
      case "move-skill-to":
        moveSkillTo(form.get("group"), form.get("skill"), form.get("position"))
        return { intent, error: null }
      case "add-section": {
        // A removed Projects section comes back by name.
        const title = form.get("title")
        if (typeof title === "string" && title.trim().toLowerCase() === "projects" && getProfile()?.projectsSection === "removed") {
          restoreProjectsSection()
          return redirect("/projects")
        }
        // Added empty: its page is where its entries go.
        return redirect(`/sections/${addCustomSection(title)}`)
      }
      case "hide-section":
      case "show-section": {
        // section: "projects", or a custom section's id. Hiding an empty one removes it.
        const section = form.get("section")
        const hidden = intent === "hide-section"
        if (section === "projects") setProjectsHidden(hidden)
        else setCustomSectionHidden(section, hidden)
        return { intent, error: null }
      }
      case "about-you":
        saveAboutYou(JSON.parse(String(form.get("aboutYou") ?? "{}")))
        return { intent, error: null }
      case "diagnose":
        // Nothing to change: the reload after an action runs the resume check again.
        return { intent, error: null }
      default:
        return data({ intent, error: "Unknown action." }, { status: 400 })
    }
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data({ intent, error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function MasterResume({ loaderData, actionData }: Route.ComponentProps) {
  const { profile, skills, aboutYou, findings, pendingImport, detected } = loaderData

  return (
    <AppShell crumbs={[{ label: "Resume" }]}>
      {pendingImport && <PendingImport sourceName={pendingImport.sourceName} text={pendingImport.text} />}
      {profile ? (
        <ProfileOverview profile={profile} skills={skills} aboutYou={aboutYou} findings={findings} />
      ) : (
        <Welcome
          detected={detected}
          fromImport={Boolean(pendingImport)}
          error={actionData?.error ?? null}
          errorFor={actionData?.intent ?? null}
        />
      )}
    </AppShell>
  )
}

// ---------- first-time experience ----------

function Welcome({
  detected,
  fromImport,
  error,
  errorFor,
}: {
  detected: Partial<Profile>
  fromImport: boolean
  error: string | null
  errorFor: Intent | null
}) {
  const navigation = useNavigation()
  const busy = (intent: Intent) =>
    navigation.state === "submitting" && navigation.formData?.get("intent") === intent
  const [typing, setTyping] = useState(false)

  if (typing) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-6">
        <header>
          <h1 className="text-2xl font-semibold">Start your profile</h1>
          <p className="mt-1 text-muted-foreground">
            {fromImport
              ? "We filled in what we could find in your resume. Check it and add the rest. "
              : "Start with who you are. "}
            Then add your work history and skills from their own pages, and projects if you have any.
          </p>
        </header>
        <ContactForm initial={detected} submitText="Create profile" onDone={() => setTyping(false)} />
      </section>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 py-6">
      <header className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Let's set up your profile</h1>
        <p className="mt-2 text-muted-foreground">
          Your profile is the resume Anvil tailors for every job. Choose how to start; you can
          change anything later.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <OptionCard
          icon={<IconFileUpload />}
          title="Upload a resume"
          description="PDF, Word (.docx) or text file, up to 5 MB."
        >
          <Form method="post" encType="multipart/form-data" className="flex flex-col gap-3">
            <input type="hidden" name="intent" value="upload" />
            <Input
              type="file"
              name="resume"
              accept={ACCEPTED_FILE_TYPES}
              required
              aria-label="Resume file"
              className="cursor-pointer"
            />
            <Button type="submit" disabled={busy("upload")}>
              {busy("upload") ? "Reading…" : "Upload"}
            </Button>
            {errorFor === "upload" && <ErrorText>{error}</ErrorText>}
          </Form>
        </OptionCard>

        <OptionCard
          icon={<IconWorld />}
          title="Import from the web"
          description="A public online resume or personal site."
        >
          <Form method="post" className="flex flex-col gap-3">
            <input type="hidden" name="intent" value="url" />
            <Input type="url" name="url" placeholder="https://your-site.com/resume" required aria-label="Resume link" />
            <Button type="submit" disabled={busy("url")}>
              {busy("url") ? "Importing…" : "Import"}
            </Button>
            {errorFor === "url" && <ErrorText>{error}</ErrorText>}
          </Form>
          <p className="text-xs text-muted-foreground">
            <strong className="font-medium text-foreground">LinkedIn?</strong> LinkedIn doesn't let other
            apps read profiles. Open your profile, choose <em>Resources → Save to PDF</em>, and upload that
            file instead.
          </p>
        </OptionCard>

        <OptionCard
          icon={<IconPencil />}
          title="Enter it by hand"
          description={
            fromImport
              ? "Start from the details found in your upload and fill in the rest yourself."
              : "Type in your work history and skills, and projects if you have any."
          }
        >
          <Button variant="outline" onClick={() => setTyping(true)}>
            Start typing
          </Button>
        </OptionCard>
      </div>
    </div>
  )
}

function OptionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border p-5">
      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-5">
        {icon}
      </div>
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="mt-auto flex flex-col gap-3">{children}</div>
    </section>
  )
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  )
}

function PendingImport({ sourceName, text }: { sourceName: string; text: string | null }) {
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          Imported text from <span className="break-all">{sourceName}</span> is ready.
        </p>
        <ClaudeImportHint />
      </div>
      <div className="flex gap-2">
        <Form method="post">
          <input type="hidden" name="intent" value="discard-import" />
          <Button type="submit" variant="ghost">
            Discard
          </Button>
        </Form>
      </div>
      {text && (
        <details className="w-full">
          <summary className="cursor-pointer text-sm font-medium">Text from your resume</summary>
          <pre className="mt-3 max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">{text}</pre>
        </details>
      )}
    </section>
  )
}

// ---------- profile overview ----------

type Profile = NonNullable<Route.ComponentProps["loaderData"]["profile"]>
type Skills = Route.ComponentProps["loaderData"]["skills"]

function ProfileOverview({
  profile,
  skills,
  aboutYou,
  findings,
}: {
  profile: Profile
  skills: Skills
  aboutYou: AboutYou | null
  findings: Finding[]
}) {
  const education = profile.education ?? []
  const alertFor = (section: FindingSection) => <SectionFindings findings={findingsIn(findings, section)} />

  return (
    <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-2">
      <h1 className="sr-only">Resume</h1>
      {/* Rendered with no findings too: it stays while its chat is open, and hides itself otherwise. */}
      <div className="empty:hidden xl:col-span-2">
        <ResumeFindingsBanner findings={findings} />
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-3">
          <AddSectionDialog
            taken={(profile.customSections ?? []).map((s) => s.title)}
            projectsRemoved={profile.projectsSection === "removed"}
          />
          <p className="text-sm text-muted-foreground">Certifications, awards, volunteering: add a section of your own.</p>
        </div>

        <ContactSection profile={profile} alert={alertFor("Basics")} />

        <SummarySection summary={profile.summary} />

        <SkillsTable groups={skills} alert={alertFor("Skills")} />

        <OverviewSection
          id="experience"
          title="Work History"
          count={profile.experience.length}
          noun="position"
          alert={alertFor("Work History")}
          add={
            <AddWorkHistoryDialog
              hasRoles={profile.experience.length > 0}
              skills={profile.skills.flatMap((group) => group.items)}
            />
          }
        >
          <ul className="flex flex-col gap-6">
            {profile.experience.map((exp, i) => (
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
        </OverviewSection>

        {/* Removed: off this page and the sidebar until it's added back from Add section. */}
        {profile.projectsSection !== "removed" && (
          <OverviewSection
            id="projects"
            title="Projects"
            count={profile.projects.length}
            noun="project"
            alert={alertFor("Projects")}
            empty="Optional. With no projects, this section is left off your resume."
            hidden={profile.projectsSection === "hidden"}
            visibility={
              <HideSectionButton
                title="Projects"
                hidden={profile.projectsSection === "hidden"}
                empty={profile.projects.length === 0}
                fields={{ section: "projects" }}
              />
            }
          >
            <ul className="flex flex-col gap-3 text-sm">
              {profile.projects.map((project, i) => (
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
          </OverviewSection>
        )}

        {(profile.customSections ?? []).map((section) => (
          <OverviewSection
            key={section.id}
            id={`section-${section.id}`}
            to={`/sections/${section.id}`}
            title={section.title}
            count={section.entries.length}
            noun="entry"
            nouns="entries"
            empty="No entries yet. With none, this section is left off your resume."
            add={<AddCustomEntryDialog section={section} />}
            hidden={Boolean(section.hidden)}
            visibility={
              <HideSectionButton
                title={section.title}
                hidden={Boolean(section.hidden)}
                empty={section.entries.length === 0}
                fields={{ section: section.id }}
              />
            }
          >
            <ul className="flex flex-col gap-3 text-sm">
              {section.entries.map((entry, i) => (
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
          </OverviewSection>
        ))}

        <OverviewSection
          id="education"
          title="Education"
          count={education.length}
          noun="school"
          alert={alertFor("Education")}
          add={<AddEducationDialog hasSchools={education.length > 0} />}
        >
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
        </OverviewSection>
        <AboutYouSection about={aboutYou} />
      </div>

      <ResumePreviewPanel
        profile={profile}
        title="Preview"
        note="Your resume as recruiters see it. Each job gets its own tailored copy."
      />
    </div>
  )
}

function OverviewSection({
  id,
  to = `/${id}`,
  title,
  count,
  noun,
  nouns,
  add,
  empty = "Nothing here yet.",
  hidden = false,
  visibility,
  alert,
  children,
}: {
  id: string
  title: string
  /** How many entries it has, shown next to the title as "3 roles". */
  count: number
  /** What one entry is called: "role". */
  noun: string
  /** What more than one are called, when it isn't `noun` + "s": "entries". */
  nouns?: string
  /** The page that edits the section, for its Manage button: `/${id}` unless given. */
  to?: string
  /** A button that adds an entry in place: shown in the heading, or in the section while it's empty. */
  add?: React.ReactNode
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
          <ManageButton to={to} section={title} />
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
