import { useId, useState } from "react"
import { Form, Link, useNavigation } from "react-router"

import { DatePicker, useToday } from "~/components/date-picker"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import { Textarea } from "~/components/ui/textarea"
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from "~/lib/application-status"
import { POSTING_FIELDS, type JobPostingParts } from "~/lib/job-posting"
import { cn } from "~/lib/utils"

export type ApplicationFormValues = JobPostingParts & {
  company: string
  role: string
  jobUrl: string | null
  status: ApplicationStatus
  startedOn: string
  submittedOn: string | null
  respondedOn: string | null
}

/** The fields of a job application, shared by the add and edit pages. */
export function ApplicationForm({
  initial,
  submitLabel,
  cancelTo,
  error,
  className,
}: {
  initial?: ApplicationFormValues
  submitLabel: string
  cancelTo: string
  error?: string | null
  /** Overrides the form's width (capped at max-w-2xl by default). */
  className?: string
}) {
  const navigation = useNavigation()
  // Only this form's submission: the application page also holds the resume editor.
  const saving = navigation.state === "submitting" && navigation.formData?.has("company") === true

  return (
    <Form method="post" className={cn("flex max-w-2xl flex-col gap-5", className)}>
      <ApplicationFields initial={initial} />
      {!initial && <AlreadyAppliedFields />}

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

/** The job's details the form starts with: all of them when editing, none when adding. */
type JobDraft = Partial<JobPostingParts> & {
  company?: string
  role?: string
  jobUrl?: string | null
}

/**
 * The inputs alone, for a form of the caller's own (the add dialog uses a
 * fetcher's). Editing (with `initial`): the status and all three dates too.
 * Adding: the job's details only; AlreadyAppliedFields sets the status.
 */
export function ApplicationFields({ initial }: { initial?: ApplicationFormValues }) {
  return (
    <>
      <JobFields initial={initial} autoFocus={!initial} />
      {initial ? (
        <>
          <Field label="Status">
            <select
              name="status"
              defaultValue={initial.status}
              className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm sm:w-48"
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <ApplicationDates initial={initial} show={["started", "sent", "response"]} />
        </>
      ) : null}
    </>
  )
}

function JobFields({ initial, autoFocus }: { initial?: JobDraft; autoFocus: boolean }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" required>
          <Input name="company" required autoFocus={autoFocus} maxLength={200} defaultValue={initial?.company} />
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
      <div className="grid gap-4 sm:grid-cols-2">
        <PostingField name="location" initial={initial} placeholder="Austin, TX or Remote (US)" />
        <PostingField name="workType" initial={initial} placeholder="Hybrid, full-time" />
      </div>
      <PostingField name="jobDescription" initial={initial} hint="About the role and company, pay, benefits" tall />
      <PostingField name="responsibilities" initial={initial} hint="What you'd do" tall />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Requirements</legend>
        <PostingField name="mustHaves" initial={initial} tall />
        <PostingField name="niceToHaves" initial={initial} hint="Preferred, not required" tall />
      </fieldset>
    </>
  )
}

/**
 * "I already applied to this job": a new application is a work in progress
 * (status wip, started today) that Anvil can tailor the resume for. Ticked, it
 * is one from the past, added only to keep track of it: Pending, with when it
 * was started and sent, or Rejected, with when the rejection came too.
 * `form` ties its inputs to a form it's rendered outside of (the Add dialog
 * shows it under all three tabs); `onChange` hears when it's ticked.
 */
export function AlreadyAppliedFields({
  form,
  onChange,
  initialStatus,
}: {
  form?: string
  onChange?: (applied: boolean) => void
  /** Pending or Rejected starts it ticked, with that status picked (adding from a board column). */
  initialStatus?: ApplicationStatus
}) {
  const [past, setPast] = useState(initialStatus !== undefined && initialStatus !== "wip")
  const [status, setStatus] = useState<"pending" | "rejected">(initialStatus === "rejected" ? "rejected" : "pending")
  const statusLabelId = useId()

  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4">
      <Label className="flex items-start gap-3 text-sm font-normal">
        <Checkbox
          checked={past}
          onCheckedChange={(checked) => {
            setPast(checked === true)
            onChange?.(checked === true)
          }}
          className="mt-0.5"
        />
        <span className="flex flex-col gap-0.5">
          <span className="font-medium">I already applied to this job</span>
          {past && (
            <span className="text-muted-foreground">
              Just keeping track of it: no tailoring. Pick where it stands.
            </span>
          )}
        </span>
      </Label>

      <input type="hidden" name="status" form={form} value={past ? status : "wip"} />
      {past && (
        <>
          <div className="flex flex-col gap-2">
            <span id={statusLabelId} className="text-sm font-medium">
              Status
            </span>
            <RadioGroup
              value={status}
              onValueChange={(value) => setStatus(value as "pending" | "rejected")}
              aria-labelledby={statusLabelId}
              className="flex flex-wrap gap-x-6 gap-y-2"
            >
              {(["pending", "rejected"] as const).map((s) => (
                <Label key={s} className="flex items-center gap-2 text-sm font-normal">
                  <RadioGroupItem value={s} />
                  {STATUS_LABELS[s]}
                  <span className="text-muted-foreground">
                    {s === "pending" ? "Waiting to hear back" : "They said no"}
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </div>
          <ApplicationDates
            form={form}
            show={status === "rejected" ? ["started", "sent", "response"] : ["started", "sent"]}
            responseLabel="Rejected"
          />
        </>
      )}
    </div>
  )
}

type DateName = "started" | "sent" | "response"

/**
 * When the user started the application, sent it and heard back: the ones in
 * `show`. Started is today unless they pick an earlier day; the others are
 * optional. No day can be in the future, and each can't come before the one
 * it follows.
 */
function ApplicationDates({
  initial,
  form,
  show,
  responseLabel = "Response",
}: {
  initial?: ApplicationFormValues
  form?: string
  show: DateName[]
  responseLabel?: string
}) {
  const today = useToday()
  const [startedOn, setStartedOn] = useState(initial?.startedOn ?? today)
  const [submittedOn, setSubmittedOn] = useState(initial?.submittedOn ?? null)
  const [respondedOn, setRespondedOn] = useState(initial?.respondedOn ?? null)
  const hintId = useId()

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Dates</legend>
      <p id={hintId} className="mb-1 text-sm text-muted-foreground">
        {initial ? "Add the other two as they happen. " : ""}Your best guess is fine.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        {show.includes("started") && (
          <DateField label="Started">
            <DatePicker
              name="startedOn"
              form={form}
              value={startedOn}
              onChange={(day) => {
                if (!day) return
                setStartedOn(day)
                // Keep the later dates from coming before it.
                if (submittedOn && submittedOn < day) setSubmittedOn(null)
                if (respondedOn && respondedOn < day) setRespondedOn(null)
              }}
              aria-describedby={hintId}
            />
          </DateField>
        )}
        {show.includes("sent") && (
          <DateField label="Sent" hint="Resume done or application sent">
            <DatePicker
              name="submittedOn"
              form={form}
              value={submittedOn}
              min={startedOn}
              clearable
              placeholder={initial ? "Not yet" : "Pick a date"}
              onChange={(day) => {
                setSubmittedOn(day)
                if (day && respondedOn && respondedOn < day) setRespondedOn(null)
              }}
            />
          </DateField>
        )}
        {show.includes("response") && (
          <DateField label={responseLabel} hint={initial ? "Rejected or moved forward" : undefined}>
            <DatePicker
              name="respondedOn"
              form={form}
              value={respondedOn}
              min={submittedOn ?? startedOn}
              clearable
              placeholder={initial ? "Not yet" : "Pick a date"}
              onChange={setRespondedOn}
            />
          </DateField>
        )}
      </div>
    </fieldset>
  )
}

/**
 * A date's label and hint. Not a <label>: the picker is a button that opens a
 * popover, and a wrapping label would forward clicks on the hint to it.
 */
function DateField({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
}

/**
 * One part of the posting. A text box that grows with what's in it: one line
 * for the short parts, several for the long ones (`tall`).
 */
function PostingField({
  name,
  initial,
  hint,
  placeholder,
  tall,
}: {
  name: keyof JobPostingParts
  initial?: JobDraft
  hint?: string
  placeholder?: string
  tall?: boolean
}) {
  const { label, max } = POSTING_FIELDS[name]
  return (
    <Field label={label} hint={hint}>
      <Textarea
        name={name}
        maxLength={max}
        placeholder={placeholder}
        defaultValue={initial?.[name] ?? ""}
        className={tall ? "min-h-28" : "min-h-9"}
      />
    </Field>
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
