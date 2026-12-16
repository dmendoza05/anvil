import { useEffect, useState } from "react"
import { useFetcher } from "react-router"
import { IconPencil } from "@tabler/icons-react"

import { CollapsibleSection } from "~/components/collapsible-section"
import { CustomFieldsInput } from "~/components/custom-fields"
import { Field } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import type { Profile } from "~/lib/db/profile.server"

const FIELDS = [
  ["Location", "location"],
  ["Email", "email"],
  ["Website", "website"],
  ["LinkedIn", "linkedin"],
  ["GitHub", "github"],
] as const

/** The resume's name, headline and contact details, in a collapsible section, with an Edit button that edits them in place. */
export function ContactSection({ profile, alert }: { profile: Profile; alert?: React.ReactNode }) {
  const [editing, setEditing] = useState(false)
  const fields: { label: string; value: string }[] = [
    ...FIELDS.flatMap(([label, key]) => (profile[key] ? [{ label, value: profile[key] }] : [])),
    ...(profile.customFields ?? []),
  ]

  return (
    <CollapsibleSection
      id="contact"
      title="Contact Information"
      alert={alert}
      actions={
        !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <IconPencil />
            Edit
          </Button>
        )
      }
    >
      {editing ? (
        <ContactForm initial={profile} onDone={() => setEditing(false)} />
      ) : (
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
      )}
    </CollapsibleSection>
  )
}

/**
 * Name, headline and contact details, saved by the Resume page's action
 * (intent=contact). With no profile yet, saving starts one. `onDone` closes the
 * form after a save, on Cancel or on Escape; without it there's no Cancel.
 */
export function ContactForm({
  initial,
  submitText = "Save",
  onDone,
}: {
  initial: Partial<Profile>
  submitText?: string
  onDone?: () => void
}) {
  const fetcher = useFetcher<{ intent: string; error: string | null }>()
  const saving = fetcher.state !== "idle"

  // Close when the save goes through (the loader has the new details by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.intent === "contact" && fetcher.data.error === null) onDone?.()
  }, [fetcher.state, fetcher.data, onDone])

  return (
    <fetcher.Form
      method="post"
      action="/resume"
      className="flex flex-col gap-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone?.()
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit()
      }}
    >
      <input type="hidden" name="intent" value="contact" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          {(id) => (
            <Input id={id} name="name" required maxLength={200} defaultValue={initial.name} autoComplete="name" autoFocus />
          )}
        </Field>
        <Field label="Headline" hint="e.g. Senior Software Engineer | TypeScript">
          {(id) => <Input id={id} name="headline" maxLength={500} defaultValue={initial.headline} />}
        </Field>
        <Field label="Location">
          {(id) => <Input id={id} name="location" maxLength={500} defaultValue={initial.location} />}
        </Field>
        <Field label="Email">
          {(id) => (
            <Input id={id} name="email" type="email" maxLength={500} defaultValue={initial.email} autoComplete="email" />
          )}
        </Field>
        <Field label="Website">
          {(id) => <Input id={id} name="website" maxLength={500} defaultValue={initial.website} placeholder="example.com" />}
        </Field>
        <Field label="LinkedIn">
          {(id) => (
            <Input id={id} name="linkedin" maxLength={500} defaultValue={initial.linkedin} placeholder="linkedin.com/in/you" />
          )}
        </Field>
        <Field label="GitHub">
          {(id) => <Input id={id} name="github" maxLength={500} defaultValue={initial.github} placeholder="github.com/you" />}
        </Field>
      </div>
      <CustomFieldsInput
        defaultValue={initial.customFields}
        hint="A phone number, portfolio or other contact detail. Printed on your resume with the others."
        placeholder={{ label: "Phone", value: "(555) 123-4567" }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Saving…" : submitText}
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onDone}>
            Cancel
          </Button>
        )}
        {fetcher.data?.intent === "contact" && fetcher.data.error && (
          <p role="alert" className="text-sm text-destructive">
            {fetcher.data.error}
          </p>
        )}
      </div>
    </fetcher.Form>
  )
}
