import { useEffect, useId, useState } from "react"
import { Link, useFetcher } from "react-router"
import { IconArrowRight, IconCheck, IconPlus } from "@tabler/icons-react"
import { cn } from "cn"

import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog"
import { useScrollEdges } from "~/hooks/use-scroll-edges"
import { RoleDatesFields } from "~/components/role-dates-fields"
import { SkillSuggestionsInput } from "~/components/skill-suggestions-input"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { ResponsibilitiesInput } from "~/routes/resume/components/responsibilities-input"
import type { SectionAction } from "~/lib/resume-section-action.server"
import { DEFAULT_SKILLS_LABEL, MAX_SKILLS_LABEL } from "~/lib/resume-limits"

/**
 * "Add role" as a popup on the Resume page: a role's details, its bullets
 * (pasted all at once or added one by one) and highlighted skills (a heading, like
 * "Technologies", and a list), saved through the Experience page's action.
 * New roles go to the top unless unticked, since the list is most recent
 * first. With "Add another" ticked the popup stays open, empty, for the next
 * role. Reordering, editing and help from Claude live on the Experience page.
 */
export function AddExperienceDialog({
  hasRoles,
  skills,
}: {
  hasRoles: boolean
  /** The user's skills, suggested for the role's highlighted skills. */
  skills: string[]
}) {
  const [open, setOpen] = useState(false)
  // Bumped each time the form starts over, so its fields start empty again.
  const [round, setRound] = useState(0)
  const [addAnother, setAddAnother] = useState(false)
  const [first, setFirst] = useState(true)
  const [pending, setPending] = useState<string | null>(null)
  const [saved, setSaved] = useState<string[]>([])
  const fetcher = useFetcher<SectionAction>()
  const saving = fetcher.state !== "idle"
  const error = fetcher.data?.ok === false ? fetcher.data.error : null
  const id = useId()
  // The header's divider shows when fields are scrolled out of sight above, the footer's when there are more below.
  const scroll = useScrollEdges<HTMLDivElement>()

  const reset = () => {
    setRound((n) => n + 1)
  }

  // Once a save goes through (the loader has the new role by then), close,
  // or start over when adding another.
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data?.ok || pending === null) return
    setSaved((list) => [...list, pending])
    setPending(null)
    if (addAnother) reset()
    else setOpen(false)
  }, [fetcher.state, fetcher.data])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          reset()
          setSaved([])
          setAddAnother(false)
          setFirst(true)
        }
        setOpen(next)
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <IconPlus />
            Add role
          </Button>
        }
      />
      {/* The header, the footer and the link under it stay put; the fields between them scroll. */}
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader
          className={cn(
            "shrink-0 border-b px-6 pt-6 pb-4 pe-14 transition-colors",
            !scroll.top && "border-transparent",
          )}
        >
          <DialogTitle>Add a role</DialogTitle>
          <DialogDescription>A job, internship or other position you held.</DialogDescription>
        </DialogHeader>

        <fetcher.Form
          key={round}
          method="post"
          action="/experience"
          className="flex min-h-0 flex-1 flex-col"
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

          <div ref={scroll.ref} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
            {saved.length > 0 && (
              <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm">
                <IconCheck className="size-4 shrink-0 text-primary" />
                <span>
                  Added <span className="font-medium">{saved.at(-1)}</span>
                  {saved.length > 1 && ` (${saved.length} roles so far)`}.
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

            {hasRoles && (
              <Label className="flex items-center gap-2 text-sm font-normal">
                <Checkbox checked={first} onCheckedChange={(checked) => setFirst(checked === true)} disabled={saving} />
                Put it at the top (it's my most recent role)
              </Label>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>

          <DialogFooter
            className={cn(
              "shrink-0 items-center border-t px-6 py-4 transition-colors sm:justify-between",
              !scroll.bottom && "border-transparent",
            )}
          >
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={addAnother} onCheckedChange={(checked) => setAddAnother(checked === true)} />
              Add another
            </Label>
            <div className="flex gap-2">
              <DialogClose render={<Button type="button" variant="ghost" disabled={saving} />}>
                {saved.length > 0 ? "Done" : "Cancel"}
              </DialogClose>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Add role"}
              </Button>
            </div>
          </DialogFooter>
        </fetcher.Form>

        <p className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-muted/40 px-6 py-3 text-xs text-muted-foreground">
          <span>Reorder roles and have Claude help with bullets on the Experience page.</span>
          <Link
            to="/experience"
            className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
          >
            Manage experience
            <IconArrowRight className="size-3.5" />
          </Link>
        </p>
      </DialogContent>
    </Dialog>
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
