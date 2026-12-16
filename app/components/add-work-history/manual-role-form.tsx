import { useEffect, useId, useState } from "react"
import { useFetcher } from "react-router"
import { IconArrowLeft, IconCheck } from "@tabler/icons-react"
import { cn } from "cn"

import { CustomFieldsInput } from "~/components/custom-fields"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { DialogClose, DialogDescription, DialogTitle } from "~/components/ui/dialog"
import { PinnedDialogBody, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { RoleDatesFields } from "~/components/role-dates-fields"
import { useCloseGuardBusy, useCloseGuardSaved } from "~/components/close-guard"
import { SkillSuggestionsInput } from "~/components/skill-suggestions-input"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { ResponsibilitiesInput } from "~/components/add-work-history/responsibilities-input"
import type { SectionAction } from "~/lib/resume-section-action.server"
import { DEFAULT_SKILLS_LABEL, MAX_SKILLS_LABEL } from "~/lib/resume-limits"

/**
 * The Manual way to add a role, a view of the Add work history popup
 * (add-work-history-dialog.tsx): the whole form at once, with the role's
 * details, its bullets (pasted all at once or added one by one) and
 * highlighted skills (a heading, like "Technologies", and a list), saved
 * through the Experience page's action. New roles go to the top unless
 * unticked, since the list is most recent first. With "Add another" ticked
 * the form starts over, empty, for the next role; otherwise `onDone` closes
 * the popup. Back returns to the popup's choice of Guided or Manual.
 */
export function ManualRoleForm({
  hasRoles,
  skills,
  onBack,
  onDone,
}: {
  hasRoles: boolean
  /** The user's skills, suggested for the role's highlighted skills. */
  skills: string[]
  onBack: () => void
  onDone: () => void
}) {
  // Bumped each time the form starts over, so its fields start empty again.
  const [round, setRound] = useState(0)
  const [addAnother, setAddAnother] = useState(false)
  const [first, setFirst] = useState(true)
  const [pending, setPending] = useState<string | null>(null)
  const [saved, setSaved] = useState<string[]>([])
  const fetcher = useFetcher<SectionAction>()
  const saving = fetcher.state !== "idle"
  useCloseGuardBusy(saving)
  const markSaved = useCloseGuardSaved()
  const error = fetcher.data?.ok === false ? fetcher.data.error : null
  const id = useId()

  // Once a save goes through (the loader has the new role by then), close,
  // or start over when adding another.
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data?.ok || pending === null) return
    setSaved((list) => [...list, pending])
    setPending(null)
    markSaved()
    if (addAnother) setRound((n) => n + 1)
    else onDone()
  }, [fetcher.state, fetcher.data])

  return (
    <>
      <PinnedDialogHeader>
        <DialogTitle>Add work history</DialogTitle>
        <DialogDescription>A job, internship or other position you held.</DialogDescription>
      </PinnedDialogHeader>

      <fetcher.Form
        key={round}
        method="post"
        action="/experience"
        className="flex flex-1 flex-col"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          setPending(
            [form.get("title"), form.get("company")]
              .map((v) => String(v ?? "").trim())
              .filter(Boolean)
              .join(" at "),
          )
          fetcher.submit(form, { method: "post", action: "/experience" })
        }}
      >
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="index" value="new" />
        {first && <input type="hidden" name="position" value="first" />}

        <PinnedDialogBody>
          {saved.length > 0 && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm">
              <IconCheck className="size-4 shrink-0 text-primary" />
              <span>
                Added <span className="font-medium">{saved.at(-1)}</span>
                {saved.length > 1 && ` (${saved.length} positions so far)`}.
              </span>
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field id={`${id}-title`} label="Title">
              <Input
                id={`${id}-title`}
                name="title"
                required
                maxLength={200}
                placeholder="Senior Engineer"
                autoComplete="off"
                autoFocus
                readOnly={saving}
              />
            </Field>
            <Field id={`${id}-company`} label="Company">
              <Input
                id={`${id}-company`}
                name="company"
                required
                maxLength={200}
                placeholder="Acme"
                autoComplete="off"
                readOnly={saving}
              />
            </Field>
            <Field id={`${id}-location`} label="Location" className="sm:col-span-2">
              <Input
                id={`${id}-location`}
                name="location"
                maxLength={200}
                placeholder="Los Angeles, CA (Remote)"
                readOnly={saving}
              />
            </Field>
            <div className="sm:col-span-2">
              <RoleDatesFields disabled={saving} />
            </div>
          </div>

          <ResponsibilitiesInput id={`${id}-bullets`} disabled={saving} />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">Highlighted skills</legend>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <Field id={`${id}-skills-label`} label="Group name" hint="The heading printed on your resume.">
                <Input
                  id={`${id}-skills-label`}
                  name="skillsLabel"
                  maxLength={MAX_SKILLS_LABEL}
                  defaultValue={DEFAULT_SKILLS_LABEL}
                  placeholder={DEFAULT_SKILLS_LABEL}
                  autoComplete="off"
                  readOnly={saving}
                />
              </Field>
              <Field id={`${id}-tech`} label="Skills" hint="Separated by commas.">
                <SkillSuggestionsInput
                  id={`${id}-tech`}
                  name="technologies"
                  suggestions={skills}
                  placeholder="React, Node.js, PostgreSQL"
                  readOnly={saving}
                />
              </Field>
            </div>
          </fieldset>

          <CustomFieldsInput disabled={saving} placeholder={{ label: "Team", value: "Platform Engineering" }} />

          {hasRoles && (
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={first} onCheckedChange={(checked) => setFirst(checked === true)} disabled={saving} />
              Put it at the top (it's my most recent position)
            </Label>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </PinnedDialogBody>

        <PinnedDialogFooter className="items-center sm:justify-between">
          <Label className="flex items-center gap-2 text-sm font-normal">
            <Checkbox checked={addAnother} onCheckedChange={(checked) => setAddAnother(checked === true)} />
            Add another
          </Label>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" disabled={saving} onClick={onBack}>
              <IconArrowLeft />
              Back
            </Button>
            <DialogClose render={<Button type="button" variant="ghost" disabled={saving} />}>
              {saved.length > 0 ? "Done" : "Cancel"}
            </DialogClose>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Add to work history"}
            </Button>
          </div>
        </PinnedDialogFooter>
      </fetcher.Form>
    </>
  )
}

function Field({
  id,
  label,
  hint,
  className,
  children,
}: {
  id: string
  label: string
  hint?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
