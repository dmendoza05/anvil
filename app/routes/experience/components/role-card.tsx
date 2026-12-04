import { useRef } from "react"

import { ClaudeText } from "~/components/claude-text"
import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"
import type { Experience } from "~/lib/db/profile.server"
import { MAX_BULLET } from "~/lib/resume-limits"
import { BulletsEditor } from "./bullets-editor"

const roleName = (role: Pick<Experience, "title" | "company">) =>
  [role.title, role.company].filter(Boolean).join(" at ") || "a new role"

/**
 * One role: its title, company, place and dates, then its bullets, each of
 * which suggests rewriting it with Claude. Edit opens the role's form.
 */
export function RoleCard({ role, index, count }: { role: Experience; index: number; count: number }) {
  const name = roleName(role)
  const dates = [role.start, role.end].filter(Boolean).join(" – ")

  return (
    <EntryCard
      index={index}
      count={count}
      name={name}
      removeText="Delete role"
      removeDescription={`This removes ${name} and its ${role.bullets.length} ${role.bullets.length === 1 ? "bullet" : "bullets"} from your master resume. Resumes you already tailored keep their own copy.`}
      header={
        <>
          <span className="block font-medium">
            {role.title} <span className="font-normal text-muted-foreground">at</span> {role.company}
          </span>
          {(role.location || dates) && (
            <span className="block text-sm text-muted-foreground">{[role.location, dates].filter(Boolean).join(" · ")}</span>
          )}
        </>
      }
      editor={(onDone) => <RoleForm index={index} role={role} onDone={onDone} />}
    >
      {role.bullets.length > 0 ? (
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed">
          {role.bullets.map((bullet, i) => (
            <li key={i}>
              <ClaudeText text={bullet} what={`a bullet in my ${name} role on my master resume`} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground italic">No bullets yet. Edit the role to add what you did there.</p>
      )}
      {role.technologies && role.technologies.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground italic">
          <span className="font-semibold">Technologies:</span> {role.technologies.join(", ")}
        </p>
      )}
    </EntryCard>
  )
}

/** The form for a role: its details and bullets. Also used to add one (`index` "new"). */
export function RoleForm({ index, role, onDone }: { index: EntryIndex; role?: Experience; onDone: () => void }) {
  const form = useRef<HTMLDivElement>(null)
  // The role as typed so far, for the request to Claude.
  const currentRole = () => {
    const value = (field: string) =>
      (form.current?.querySelector<HTMLInputElement>(`[name="${field}"]`)?.value ?? "").trim()
    return roleName({ title: value("title"), company: value("company") })
  }

  return (
    <EntryForm index={index} onDone={onDone} submitText={index === "new" ? "Add role" : "Save"}>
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
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start">
              {(id) => <Input id={id} name="start" maxLength={100} defaultValue={role?.start} placeholder="Mar 2021" />}
            </Field>
            <Field label="End">
              {(id) => <Input id={id} name="end" maxLength={100} defaultValue={role?.end} placeholder="Present" />}
            </Field>
          </div>
        </div>
        <BulletsEditor initial={role?.bullets ?? []} role={currentRole} maxLength={MAX_BULLET} />
        <Field label="Technologies" hint="Separated by commas. Shown on a line under the bullets.">
          {(id) => (
            <Input
              id={id}
              name="technologies"
              defaultValue={role?.technologies?.join(", ")}
              placeholder="React, Node.js, PostgreSQL"
            />
          )}
        </Field>
      </div>
    </EntryForm>
  )
}
