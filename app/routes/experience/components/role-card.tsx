import { useRef } from "react"

import { CustomFieldLines, CustomFieldsInput } from "~/components/custom-fields"
import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { RoleDatesFields } from "~/components/role-dates-fields"
import { SkillSuggestionsInput } from "~/components/skill-suggestions-input"
import { Input } from "~/components/ui/input"
import type { Experience } from "~/lib/db/profile.server"
import { DEFAULT_SKILLS_LABEL, MAX_BULLET, MAX_SKILLS_LABEL, skillsLabel } from "~/lib/resume-limits"
import { BulletsEditor } from "./bullets-editor"
import type { Finding } from "~/lib/resume-check"
import { BulletsTable } from "./bullets-table"
import { FindingCounts, FindingLines } from "./role-findings"

const roleName = (role: Pick<Experience, "title" | "company">) =>
  [role.title, role.company].filter(Boolean).join(" at ") || "a new position"

/**
 * One role: its title, company, place and dates, then its bullets as a table
 * that edits, reorders, adds and deletes them one at a time. Edit opens the
 * role's form.
 */
export function RoleCard({
  role,
  index,
  count,
  skills,
  findings,
}: {
  role: Experience
  index: number
  count: number
  /** The user's skills, suggested for the role's highlighted skills. */
  skills: string[]
  /** The resume check's findings about this role and its bullets. */
  findings: Finding[]
}) {
  const name = roleName(role)
  const dates = [role.start, role.end].filter(Boolean).join(" – ")

  return (
    <EntryCard
      index={index}
      count={count}
      name={name}
      removeText="Delete position"
      removeDescription={`This removes ${name} and its ${role.bullets.length} ${role.bullets.length === 1 ? "bullet" : "bullets"} from your resume. Resumes you already tailored keep their own copy.`}
      header={
        <>
          <span className="block font-medium">
            {role.title} <span className="font-normal text-muted-foreground">at</span> {role.company}
          </span>
          {(role.location || dates) && (
            <span className="block text-sm text-muted-foreground">{[role.location, dates].filter(Boolean).join(" · ")}</span>
          )}
          <FindingCounts findings={findings} className="mt-1" />
        </>
      }
      editor={(onDone) => <RoleForm index={index} role={role} skills={skills} onDone={onDone} />}
    >
      <FindingLines findings={findings.filter((f) => f.bullet === undefined)} className="mb-3" />
      <BulletsTable
        roleIndex={index}
        roleName={name}
        bullets={role.bullets}
        notes={role.bulletNotes ?? []}
        findings={findings.filter((f) => f.bullet !== undefined)}
      />
      {role.technologies && role.technologies.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground italic">
          <span className="font-semibold">{skillsLabel(role)}:</span> {role.technologies.join(", ")}
        </p>
      )}
      <CustomFieldLines fields={role.customFields} className="mt-3" />
    </EntryCard>
  )
}

/** The form for a role: its details and bullets. Also used to add one (`index` "new"). */
export function RoleForm({
  index,
  role,
  skills,
  onDone,
}: {
  index: EntryIndex
  role?: Experience
  skills: string[]
  onDone: () => void
}) {
  const form = useRef<HTMLDivElement>(null)
  // The role as typed so far, for the request to Claude.
  const currentRole = () => {
    const value = (field: string) =>
      (form.current?.querySelector<HTMLInputElement>(`[name="${field}"]`)?.value ?? "").trim()
    return roleName({ title: value("title"), company: value("company") })
  }

  return (
    <EntryForm index={index} onDone={onDone} submitText={index === "new" ? "Add to work history" : "Save"}>
      <div ref={form} className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title">
            {(id) => <Input id={id} name="title" required maxLength={200} defaultValue={role?.title} autoFocus />}
          </Field>
          <Field label="Company">
            {(id) => <Input id={id} name="company" required maxLength={200} defaultValue={role?.company} />}
          </Field>
          <Field label="Location">
            {(id) => (
              <Input id={id} name="location" maxLength={200} defaultValue={role?.location} placeholder="Los Angeles, CA (Remote)" />
            )}
          </Field>
          <RoleDatesFields initialStart={role?.start} initialEnd={role?.end} />
        </div>
        <BulletsEditor initial={role?.bullets ?? []} role={currentRole} maxLength={MAX_BULLET} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-medium">Highlighted skills</legend>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <Field label="Group name" hint="The heading printed on your resume.">
              {(id) => (
                <Input
                  id={id}
                  name="skillsLabel"
                  maxLength={MAX_SKILLS_LABEL}
                  defaultValue={skillsLabel(role ?? {})}
                  placeholder={DEFAULT_SKILLS_LABEL}
                />
              )}
            </Field>
            <Field label="Skills" hint="Separated by commas. Shown on a line under the bullets.">
              {(id) => (
                <SkillSuggestionsInput
                  id={id}
                  name="technologies"
                  suggestions={skills}
                  defaultValue={role?.technologies?.join(", ")}
                  placeholder="React, Node.js, PostgreSQL"
                />
              )}
            </Field>
          </div>
        </fieldset>
        <CustomFieldsInput defaultValue={role?.customFields} placeholder={{ label: "Team", value: "Platform Engineering" }} />
      </div>
    </EntryForm>
  )
}
