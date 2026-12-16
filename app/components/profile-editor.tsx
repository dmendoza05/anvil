import { useEffect, useMemo, useState } from "react"
import { Form, Link, useNavigation } from "react-router"
import { IconPlus, IconTrash } from "@tabler/icons-react"

import { CustomFieldsInput } from "~/components/custom-fields"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import type { CustomField, Profile } from "~/lib/db/profile.server"
import { DEFAULT_SKILLS_LABEL, MAX_SKILLS_LABEL } from "~/lib/resume-limits"

/*
 * Editing works on a "draft": the profile with lists that people type as text
 * (bullets one per line, skills and languages separated by commas). It turns
 * back into a Profile on submit, with blank rows dropped.
 */
type ExperienceDraft = {
  company: string
  title: string
  location: string
  start: string
  end: string
  bullets: string
  technologies: string
  skillsLabel: string
  customFields: CustomField[]
}
type SkillDraft = { label: string; items: string }
type ProjectDraft = { name: string; description: string; url: string; technologies: string; customFields: CustomField[] }
type EducationDraft = {
  institution: string
  degree: string
  location: string
  date: string
  gpa: string
  honors: string
  minor: string
  coursework: string
  customFields: CustomField[]
}

type Draft = {
  name: string
  headline: string
  location: string
  email: string
  website: string
  linkedin: string
  github: string
  customFields: CustomField[]
  summary: string
  experience: ExperienceDraft[]
  skills: SkillDraft[]
  projects: ProjectDraft[]
  education: EducationDraft[]
}

const emptyExperience: ExperienceDraft = { company: "", title: "", location: "", start: "", end: "", bullets: "", technologies: "", skillsLabel: "", customFields: [] }
const emptySkill: SkillDraft = { label: "", items: "" }
const emptyProject: ProjectDraft = { name: "", description: "", url: "", technologies: "", customFields: [] }
const emptyEducation: EducationDraft = {
  institution: "",
  degree: "",
  location: "",
  date: "",
  gpa: "",
  honors: "",
  minor: "",
  coursework: "",
  customFields: [],
}

function toDraft(p: Partial<Profile>): Draft {
  return {
    name: p.name ?? "",
    headline: p.headline ?? "",
    location: p.location ?? "",
    email: p.email ?? "",
    website: p.website ?? "",
    linkedin: p.linkedin ?? "",
    github: p.github ?? "",
    customFields: p.customFields ?? [],
    summary: p.summary ?? "",
    experience: p.experience?.length
      ? p.experience.map((e) => ({
          company: e.company,
          title: e.title,
          location: e.location ?? "",
          start: e.start ?? "",
          end: e.end ?? "",
          bullets: e.bullets.join("\n"),
          technologies: (e.technologies ?? []).join(", "),
          skillsLabel: e.skillsLabel ?? "",
          customFields: e.customFields ?? [],
        }))
      : [emptyExperience],
    skills: p.skills?.length
      ? p.skills.map((s) => ({ label: s.label, items: s.items.join(", ") }))
      : [emptySkill],
    projects: p.projects?.length
      ? p.projects.map((pr) => ({
          name: pr.name,
          description: pr.description ?? "",
          url: pr.url ?? "",
          technologies: (pr.technologies ?? []).join(", "),
          customFields: pr.customFields ?? [],
        }))
      : [emptyProject],
    education: p.education?.length
      ? p.education.map((ed) => ({
          institution: ed.institution,
          degree: ed.degree ?? "",
          location: ed.location ?? "",
          date: ed.date ?? "",
          gpa: ed.gpa ?? "",
          honors: ed.honors ?? "",
          minor: ed.minor ?? "",
          coursework: (ed.coursework ?? []).join(", "),
          customFields: ed.customFields ?? [],
        }))
      : [emptyEducation],
  }
}

const list = (text: string, separator: string | RegExp) =>
  text.split(separator).map((s) => s.trim()).filter(Boolean)
const isBlank = (row: Record<string, string | CustomField[]>) =>
  Object.values(row).every((v) => (typeof v === "string" ? !v.trim() : v.length === 0))
/** Custom fields with a label or a value (the server says which half is missing), or undefined when there are none. */
const fields = (list: CustomField[]) => {
  const kept = list.map((f) => ({ label: f.label.trim(), value: f.value.trim() })).filter((f) => f.label || f.value)
  return kept.length ? kept : undefined
}
const opt = (v: string) => v.trim() || undefined

function fromDraft(d: Draft): Profile {
  return {
    name: d.name.trim(),
    headline: opt(d.headline),
    location: opt(d.location),
    email: opt(d.email),
    website: opt(d.website),
    linkedin: opt(d.linkedin),
    github: opt(d.github),
    customFields: fields(d.customFields),
    summary: opt(d.summary),
    experience: d.experience.filter((e) => !isBlank(e)).map((e) => ({
      company: e.company.trim(),
      title: e.title.trim(),
      location: opt(e.location),
      start: opt(e.start),
      end: opt(e.end),
      bullets: list(e.bullets.replace(/^[•\-*]\s*/gm, ""), "\n"),
      technologies: list(e.technologies, ","),
      skillsLabel: opt(e.skillsLabel),
      customFields: fields(e.customFields),
    })),
    skills: d.skills.filter((s) => !isBlank(s)).map((s) => ({ label: s.label.trim(), items: list(s.items, ",") })),
    projects: d.projects.filter((p) => !isBlank(p)).map((p) => ({
      name: p.name.trim(),
      description: opt(p.description),
      url: opt(p.url),
      technologies: list(p.technologies, ","),
      customFields: fields(p.customFields),
    })),
    education: d.education.filter((ed) => !isBlank(ed)).map((ed) => ({
      institution: ed.institution.trim(),
      degree: opt(ed.degree),
      location: opt(ed.location),
      date: opt(ed.date),
      gpa: opt(ed.gpa),
      honors: opt(ed.honors),
      minor: opt(ed.minor),
      coursework: list(ed.coursework, ","),
      customFields: fields(ed.customFields),
    })),
  }
}

/** Turn "experience[0].company is required." into "Position 1: company is required." */
export function friendlyProfileError(message: string) {
  const labels: Record<string, string> = { experience: "Position", skills: "Skill group", projects: "Project", education: "School" }
  const fields: Record<string, string> = { label: "group name", institution: "school name" }
  return message
    .replace(/customFields\[(\d+)\]/, (_, n: string) => `custom field ${Number(n) + 1}`)
    .replace(/^(experience|skills|projects|education)\[(\d+)\]\.(\w+)/, (_, section: string, i: string, field: string) =>
    `${labels[section]} ${Number(i) + 1}: ${fields[field] ?? field}`,
  ).replace(/^name is required/, "Your name is required")
}

export function ProfileEditor({
  initial,
  error,
  cancelTo,
  submitLabel = "Save profile",
  onChange,
}: {
  initial: Partial<Profile>
  error?: string
  cancelTo: string
  submitLabel?: string
  /** Called with the resume as it stands after every edit. */
  onChange?: (profile: Profile) => void
}) {
  const [draft, setDraft] = useState(() => toDraft(initial))
  // The form doesn't edit the user's own sections (Languages, Certifications...) or whether
  // Projects shows: they stay as the resume has them.
  const [kept] = useState(() => ({
    ...(initial.customSections && { customSections: initial.customSections }),
    ...(initial.projectsSection && { projectsSection: initial.projectsSection }),
  }))
  const profile = useMemo(() => ({ ...fromDraft(draft), ...kept }), [draft, kept])
  useEffect(() => onChange?.(profile), [profile, onChange])
  const navigation = useNavigation()
  // Only this form's submission: a page can hold other forms (the application page does).
  const saving = navigation.state === "submitting" && navigation.formData?.has("profile") === true

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  function updateRow<K extends "experience" | "skills" | "projects" | "education">(
    key: K,
    index: number,
    patch: Partial<Draft[K][number]>,
  ) {
    setDraft((d) => ({
      ...d,
      [key]: (d[key] as Draft[K][number][]).map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }))
  }
  function addRow<K extends "experience" | "skills" | "projects" | "education">(key: K, row: Draft[K][number]) {
    setDraft((d) => ({ ...d, [key]: [...(d[key] as Draft[K][number][]), row] }))
  }
  function removeRow(key: "experience" | "skills" | "projects" | "education", index: number) {
    setDraft((d) => ({ ...d, [key]: d[key].filter((_, i) => i !== index) }))
  }

  return (
    <Form method="post" className="flex max-w-3xl flex-col gap-8">
      <input type="hidden" name="profile" value={JSON.stringify(profile)} />

      <Section title="Basics" id="basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required>
            <Input value={draft.name} onChange={(e) => set("name", e.target.value)} required autoComplete="name" />
          </Field>
          <Field label="Headline" hint="e.g. Senior Software Engineer | TypeScript">
            <Input value={draft.headline} onChange={(e) => set("headline", e.target.value)} />
          </Field>
          <Field label="Location">
            <Input value={draft.location} onChange={(e) => set("location", e.target.value)} />
          </Field>
          <Field label="Email">
            <Input type="email" value={draft.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />
          </Field>
          <Field label="Website">
            <Input value={draft.website} onChange={(e) => set("website", e.target.value)} placeholder="example.com" />
          </Field>
          <Field label="LinkedIn">
            <Input value={draft.linkedin} onChange={(e) => set("linkedin", e.target.value)} placeholder="linkedin.com/in/you" />
          </Field>
          <Field label="GitHub">
            <Input value={draft.github} onChange={(e) => set("github", e.target.value)} placeholder="github.com/you" />
          </Field>
        </div>
        <CustomFieldsInput
          post={false}
          value={draft.customFields}
          onChange={(customFields) => set("customFields", customFields)}
          hint="A phone number, portfolio or other contact detail. Printed with the others."
          placeholder={{ label: "Phone", value: "(555) 123-4567" }}
        />
        <Field label="Summary" hint="2–4 sentences about what you do best">
          <Textarea rows={4} value={draft.summary} onChange={(e) => set("summary", e.target.value)} />
        </Field>
      </Section>

      <Section title="Skills" id="skills">
        <p className="-mt-2 text-sm text-muted-foreground">
          Skills come first: recruiters scan them in the first few seconds. Name specific tools, e.g. "AWS (S3, Lambda)" rather than "AWS".
        </p>
        {draft.skills.map((skill, i) => (
          <Row key={i} label={`Skill group ${i + 1}`} onRemove={() => removeRow("skills", i)}>
            <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
              <Field label="Group">
                <Input value={skill.label} onChange={(e) => updateRow("skills", i, { label: e.target.value })} placeholder="Languages" />
              </Field>
              <Field label="Skills" hint="Separate with commas">
                <Input value={skill.items} onChange={(e) => updateRow("skills", i, { items: e.target.value })} placeholder="TypeScript, React, SQL" />
              </Field>
            </div>
          </Row>
        ))}
        <AddButton onClick={() => addRow("skills", emptySkill)}>Add skill group</AddButton>
      </Section>

      <Section title="Work History" id="experience">
        <p className="-mt-2 text-sm text-muted-foreground">
          Most recent first. Start each line with a past-tense verb, say what the business or system was, and add a number where you can, e.g. "Built a claims portal in React serving 40K+ policyholders". No periods at the end.
        </p>
        {draft.experience.map((exp, i) => (
          <Row key={i} label={`Position ${i + 1}`} onRemove={() => removeRow("experience", i)}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title">
                <Input value={exp.title} onChange={(e) => updateRow("experience", i, { title: e.target.value })} />
              </Field>
              <Field label="Company">
                <Input value={exp.company} onChange={(e) => updateRow("experience", i, { company: e.target.value })} />
              </Field>
              <Field label="Location">
                <Input value={exp.location} onChange={(e) => updateRow("experience", i, { location: e.target.value })} placeholder="Los Angeles, CA (Remote)" />
              </Field>
              <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
                <Field label="Start">
                  <Input value={exp.start} onChange={(e) => updateRow("experience", i, { start: e.target.value })} placeholder="Mar 2021" />
                </Field>
                <Field label="End">
                  <Input value={exp.end} onChange={(e) => updateRow("experience", i, { end: e.target.value })} placeholder="Present" />
                </Field>
              </div>
            </div>
            <Field label="What you did" hint="One accomplishment per line, most impressive first">
              <Textarea rows={5} value={exp.bullets} onChange={(e) => updateRow("experience", i, { bullets: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <Field label="Highlighted skill group name" hint="The heading printed on the resume">
                <Input value={exp.skillsLabel} onChange={(e) => updateRow("experience", i, { skillsLabel: e.target.value })} placeholder={DEFAULT_SKILLS_LABEL} maxLength={MAX_SKILLS_LABEL} />
              </Field>
              <Field label="Highlighted skills" hint="Separate with commas">
                <Input value={exp.technologies} onChange={(e) => updateRow("experience", i, { technologies: e.target.value })} placeholder="React, Node.js, PostgreSQL" />
              </Field>
            </div>
            <CustomFieldsInput
              post={false}
              value={exp.customFields}
              onChange={(customFields) => updateRow("experience", i, { customFields })}
              placeholder={{ label: "Team", value: "Platform Engineering" }}
            />
          </Row>
        ))}
        <AddButton onClick={() => addRow("experience", emptyExperience)}>Add position</AddButton>
      </Section>

      <Section title="Projects" id="projects">
        {draft.projects.map((project, i) => (
          <Row key={i} label={`Project ${i + 1}`} onRemove={() => removeRow("projects", i)}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <Input value={project.name} onChange={(e) => updateRow("projects", i, { name: e.target.value })} />
              </Field>
              <Field label="Link">
                <Input value={project.url} onChange={(e) => updateRow("projects", i, { url: e.target.value })} placeholder="github.com/you/project" />
              </Field>
            </div>
            <Field label="Description">
              <Textarea rows={2} value={project.description} onChange={(e) => updateRow("projects", i, { description: e.target.value })} />
            </Field>
            <Field label="Technologies" hint="Separate with commas">
              <Input value={project.technologies} onChange={(e) => updateRow("projects", i, { technologies: e.target.value })} />
            </Field>
            <CustomFieldsInput
              post={false}
              value={project.customFields}
              onChange={(customFields) => updateRow("projects", i, { customFields })}
            />
          </Row>
        ))}
        <AddButton onClick={() => addRow("projects", emptyProject)}>Add project</AddButton>
      </Section>

      <Section title="Education" id="education">
        {draft.education.map((ed, i) => (
          <Row key={i} label={`School ${i + 1}`} onRemove={() => removeRow("education", i)}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="School">
                <Input value={ed.institution} onChange={(e) => updateRow("education", i, { institution: e.target.value })} />
              </Field>
              <Field label="Degree">
                <Input value={ed.degree} onChange={(e) => updateRow("education", i, { degree: e.target.value })} placeholder="B.S. Computer Science" />
              </Field>
              <Field label="Location">
                <Input value={ed.location} onChange={(e) => updateRow("education", i, { location: e.target.value })} />
              </Field>
              <Field label="Graduated" hint="Month and year only">
                <Input value={ed.date} onChange={(e) => updateRow("education", i, { date: e.target.value })} placeholder="May 2015" />
              </Field>
              <Field label="Minor">
                <Input value={ed.minor} onChange={(e) => updateRow("education", i, { minor: e.target.value })} placeholder="Mathematics" />
              </Field>
              <Field label="GPA">
                <Input value={ed.gpa} onChange={(e) => updateRow("education", i, { gpa: e.target.value })} placeholder="3.8/4.0" />
              </Field>
              <Field label="Honors">
                <Input value={ed.honors} onChange={(e) => updateRow("education", i, { honors: e.target.value })} placeholder="Magna cum laude" />
              </Field>
              <Field label="Relevant coursework" hint="Separated by commas">
                <Input value={ed.coursework} onChange={(e) => updateRow("education", i, { coursework: e.target.value })} placeholder="Algorithms, Databases" />
              </Field>
            </div>
            <CustomFieldsInput
              post={false}
              value={ed.customFields}
              onChange={(customFields) => updateRow("education", i, { customFields })}
              placeholder={{ label: "Thesis", value: "Faster graph queries on GPUs" }}
            />
          </Row>
        ))}
        <AddButton onClick={() => addRow("education", emptyEducation)}>Add school</AddButton>
      </Section>

      {/* The shadow covers the scroll area's bottom padding, so nothing shows below the bar. */}
      <div className="sticky bottom-0 z-10 flex items-center gap-3 border-t bg-background py-4 shadow-[0_1rem_0_0_var(--background)]">
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        <Button variant="ghost" size="lg" nativeButton={false} render={<Link to={cancelTo} />}>
          Cancel
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Form>
  )
}

function Section({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-4 flex-col gap-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string
  hint?: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
        {hint && <span className="ml-2 font-normal text-muted-foreground">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

function Row({ label, onRemove, children }: { label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="flex items-center justify-between">
        <legend className="text-sm font-medium text-muted-foreground">{label}</legend>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${label.toLowerCase()}`}>
          <IconTrash />
        </Button>
      </div>
      {children}
    </fieldset>
  )
}

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" variant="outline" className="self-start" onClick={onClick}>
      <IconPlus />
      {children}
    </Button>
  )
}
