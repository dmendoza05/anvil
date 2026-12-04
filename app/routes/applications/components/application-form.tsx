import { Form, Link, useNavigation } from "react-router"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from "~/lib/application-status"

export type ApplicationFormValues = {
  company: string
  role: string
  jobUrl: string | null
  jobDescription: string | null
  status: ApplicationStatus
}

/** The fields of a job application, shared by the add and edit pages. */
export function ApplicationForm({
  initial,
  submitLabel,
  cancelTo,
  error,
}: {
  initial?: ApplicationFormValues
  submitLabel: string
  cancelTo: string
  error?: string | null
}) {
  const navigation = useNavigation()
  // Only this form's submission: the application page also holds the resume editor.
  const saving = navigation.state === "submitting" && navigation.formData?.has("company") === true

  return (
    <Form method="post" className="flex max-w-2xl flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" required>
          <Input name="company" required autoFocus={!initial} maxLength={200} defaultValue={initial?.company} />
        </Field>
        <Field label="Role" required>
          <Input name="role" required maxLength={200} placeholder="Frontend Engineer" defaultValue={initial?.role} />
        </Field>
      </div>
      <Field label="Job posting link">
        <Input
          name="jobUrl"
          type="url"
          placeholder="https://company.com/careers/123"
          defaultValue={initial?.jobUrl ?? ""}
        />
      </Field>
      <Field label="Job description" hint="Paste the whole posting">
        <Textarea name="jobDescription" rows={10} maxLength={50_000} defaultValue={initial?.jobDescription ?? ""} />
      </Field>
      <Field label="Status">
        <select
          name="status"
          defaultValue={initial?.status ?? "pending"}
          className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm sm:w-48"
        >
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </Field>

      <div className="flex items-center gap-3">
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
