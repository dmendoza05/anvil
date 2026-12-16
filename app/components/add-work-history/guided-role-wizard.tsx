import { useEffect, useId, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconArrowLeft, IconArrowRight, IconListCheck, IconMessageChatbot } from "@tabler/icons-react"
import { cn } from "cn"

import { PinnedDialogBody, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { RoleDatesFields } from "~/components/role-dates-fields"
import { useCloseGuardBusy } from "~/components/close-guard"
import { SkillSuggestionsInput } from "~/components/skill-suggestions-input"
import { Button } from "~/components/ui/button"
import { DialogDescription, DialogTitle } from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { formatMonth, monthIndex, PRESENT, type YearMonth } from "~/lib/resume-dates"
import { DEFAULT_SKILLS_LABEL, MAX_SKILLS_LABEL } from "~/lib/resume-limits"
import type { SectionAction } from "~/lib/resume-section-action.server"
import { ResponsibilitiesInput, type ResponsibilitiesHandle } from "~/components/add-work-history/responsibilities-input"
import { RoleChat } from "~/components/add-work-history/role-chat"
import { AchievementPicker, type RoleContext } from "~/components/add-work-history/role-wizard-helpers"
import { useToday } from "~/components/date-picker"

const STEPS = [
  "Where did you work?",
  "How long did you work there?",
  "What did you do there?",
  "Which skills did you use there?",
] as const

type Helper = "guided" | "ai"

type Dates = { start: YearMonth | null; end: YearMonth | typeof PRESENT | null }

/**
 * The Guided way to add a role, a view of the Add work history popup
 * (add-work-history-dialog.tsx): four steps, for people who'd rather be asked
 * than face the whole form. 1, where you worked (title, company, location);
 * 2, how long (start and end months, and the time that comes to); 3, what you
 * did, Guided (buttons for kinds of accomplishment, each with a short form
 * that writes a bullet, which AI can reword) or in a chat with AI; 4, the
 * role's highlighted skills. "Add to work history" saves it through the Experience
 * page's action, like the Add work history popup, placed in the list by its dates.
 *
 * All the steps stay in one form (the ones not showing are hidden), so
 * going back keeps what was typed. Next checks the step's fields first.
 */
export function GuidedRoleWizard({
  skills,
  onBack,
  onDone,
}: {
  /** The user's skills, suggested for the role's highlighted skills. */
  skills: string[]
  /** Back from the first step: to the popup's choice of Guided or Manual. */
  onBack: () => void
  /** Called once the role is saved, to close the popup. */
  onDone: () => void
}) {
  const [step, setStep] = useState(0)
  const [dates, setDates] = useState<Dates>({ start: null, end: null })
  // Step 3's helper: the guided buttons, or a chat with AI.
  const [helper, setHelper] = useState<Helper>("guided")
  const [saving, setSaving] = useState(false)
  const fetcher = useFetcher<SectionAction>()
  const busy = saving || fetcher.state !== "idle"
  useCloseGuardBusy(busy)
  const error = fetcher.data?.ok === false ? fetcher.data.error : null
  const form = useRef<HTMLFormElement>(null)
  const stepRefs = useRef<(HTMLDivElement | null)[]>([])
  const bullets = useRef<ResponsibilitiesHandle>(null)
  const id = useId()
  const last = step === STEPS.length - 1

  // Close once the save goes through (the loader has the new role by then).
  useEffect(() => {
    if (fetcher.state !== "idle" || !saving) return
    setSaving(false)
    if (fetcher.data?.ok) onDone()
  }, [fetcher.state, fetcher.data])

  /** Whether the step's fields are filled in right; if not, the browser points at the first that isn't. */
  const stepValid = (index: number) => {
    const fields = stepRefs.current[index]?.querySelectorAll<HTMLInputElement>("input, textarea, select") ?? []
    for (const field of fields) if (!field.checkValidity()) return (field.reportValidity(), false)
    return true
  }

  // Set when the user moves to another step, so its first field gets focus (on opening, autoFocus does it).
  const moved = useRef(false)
  const goTo = (index: number) => {
    moved.current = true
    setStep(index)
  }
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    stepRefs.current[step]
      ?.querySelector<HTMLElement>('input:not([type="hidden"]):not([tabindex="-1"]), textarea, button')
      ?.focus()
  }, [step])

  const next = () => {
    if (stepValid(step)) goTo(step + 1)
  }

  const value = (name: string) => String(new FormData(form.current ?? undefined).get(name) ?? "").trim()
  /** The role as the wizard holds it now, for the AI. */
  const roleContext = (): RoleContext => ({
    title: value("title"),
    company: value("company"),
    location: value("location"),
    start: dates.start ? formatMonth(dates.start) : "",
    end: dates.end === PRESENT ? PRESENT : dates.end ? formatMonth(dates.end) : "",
    others: bullets.current?.bullets() ?? [],
  })

  return (
    <>
      <PinnedDialogHeader>
        <DialogTitle>Add work history, step by step</DialogTitle>
        <DialogDescription>
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </DialogDescription>
        <ol className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden>
          {STEPS.map((label, i) => (
            <li
              key={label}
              className={cn("h-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")}
            />
          ))}
        </ol>
      </PinnedDialogHeader>

      <fetcher.Form
        ref={form}
        method="post"
        action="/experience"
        className="flex flex-1 flex-col"
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement) || e.defaultPrevented) return
          // Enter in a field goes on to the next step; on the last one it doesn't save: only Add to work history does.
          e.preventDefault()
          if (!last) next()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          // Enter in a field before the last step goes on to the next one.
          if (!last) return next()
          const submitter = (e.nativeEvent as SubmitEvent).submitter
          if (!submitter?.hasAttribute("data-save")) return
          // A field emptied on an earlier step: go back to it, where the browser can point at it.
          const invalid = STEPS.map((_, i) => i)
            .slice(0, -1)
            .find(
              (i) =>
                ![...(stepRefs.current[i]?.querySelectorAll<HTMLInputElement>("input") ?? [])].every(
                  (f) => f.validity.valid,
                ),
            )
          if (invalid !== undefined) {
            goTo(invalid)
            return requestAnimationFrame(() => stepValid(invalid))
          }
          setSaving(true)
          fetcher.submit(new FormData(e.currentTarget), { method: "post", action: "/experience" })
        }}
      >
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="index" value="new" />
        {/* Goes where its dates put it in the list, most recent first. */}
        <input type="hidden" name="position" value="date" />

        <PinnedDialogBody>
          {/* 1. Where did you work? */}
          <div ref={(el) => void (stepRefs.current[0] = el)} hidden={step !== 0} className="flex flex-col gap-4">
            <Field id={`${id}-company`} label="Company" hint="The company, school or organization you worked for.">
              <Input
                id={`${id}-company`}
                name="company"
                required
                maxLength={200}
                placeholder="Acme"
                autoComplete="off"
                autoFocus
                readOnly={busy}
              />
            </Field>
            <Field id={`${id}-title`} label="Your title" hint="As it was on your offer letter or badge.">
              <Input
                id={`${id}-title`}
                name="title"
                required
                maxLength={200}
                placeholder="Senior Engineer"
                autoComplete="off"
                readOnly={busy}
              />
            </Field>
            <Field
              id={`${id}-location`}
              label="Where"
              hint="City and state or country. Add (Remote) if you worked remotely."
            >
              <Input
                id={`${id}-location`}
                name="location"
                maxLength={200}
                placeholder="Los Angeles, CA (Remote)"
                readOnly={busy}
              />
            </Field>
          </div>

          {/* 2. How long did you work there? */}
          <div ref={(el) => void (stepRefs.current[1] = el)} hidden={step !== 1} className="flex flex-col gap-4">
            <RoleDatesFields disabled={busy} onChange={setDates} />
            <Duration dates={dates} />
          </div>

          {/* 3. What did you do there? */}
          <div ref={(el) => void (stepRefs.current[2] = el)} hidden={step !== 2} className="flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">How do you want to write it?</p>
                <Tabs value={helper} onValueChange={(value) => setHelper(value as Helper)}>
                  <TabsList aria-label="How to write what you did">
                    <TabsTrigger value="guided" disabled={busy}>
                      <IconListCheck />
                      Guided
                    </TabsTrigger>
                    <TabsTrigger value="ai" disabled={busy}>
                      <IconMessageChatbot />
                      AI
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Both stay mounted, so switching keeps what's half written and the chat's history. */}
              <div hidden={helper !== "guided"} className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">What did you do there? Pick any that fit.</p>
                <AchievementPicker
                  onAdd={(bullet) => bullets.current?.add([bullet])}
                  context={roleContext}
                  disabled={busy}
                />
              </div>
              <div hidden={helper !== "ai"}>
                <RoleChat context={roleContext} onAdd={(bullet) => bullets.current?.add([bullet])} disabled={busy} />
              </div>
            </div>

            <ResponsibilitiesInput
              ref={bullets}
              id={`${id}-bullets`}
              defaultMode="list"
              switchable={false}
              disabled={busy}
            />
          </div>

          {/* 4. Which skills did you use there? */}
          <div ref={(el) => void (stepRefs.current[3] = el)} hidden={step !== 3} className="flex flex-col gap-5">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium">Highlighted skills</legend>
              <p className="-mt-1 mb-1 text-xs text-muted-foreground">
                A line under the position's bullets on your resume, like "Technologies: React, Node.js". Leave the skills
                empty to skip it.
              </p>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <Field id={`${id}-skills-label`} label="Group name" hint="The heading printed on your resume.">
                  <Input
                    id={`${id}-skills-label`}
                    name="skillsLabel"
                    maxLength={MAX_SKILLS_LABEL}
                    defaultValue={DEFAULT_SKILLS_LABEL}
                    placeholder={DEFAULT_SKILLS_LABEL}
                    autoComplete="off"
                    readOnly={busy}
                  />
                </Field>
                <Field id={`${id}-tech`} label="Skills" hint="Separated by commas.">
                  <SkillSuggestionsInput
                    id={`${id}-tech`}
                    name="technologies"
                    suggestions={skills}
                    placeholder="React, Node.js, PostgreSQL"
                    readOnly={busy}
                  />
                </Field>
              </div>
            </fieldset>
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
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => (step === 0 ? onBack() : goTo(step - 1))}
          >
            <IconArrowLeft />
            Back
          </Button>
          {/*
           * Separate keys: without them React turns the Next button into the
           * submit button mid-click, and the browser finishes that click as a
           * submit, saving the role the moment the last step opens.
           */}
          {last ? (
            <Button key="save" type="submit" data-save disabled={busy}>
              {busy ? "Saving…" : "Add to work history"}
            </Button>
          ) : (
            <Button
              key="next"
              type="button"
              onClick={(e) => {
                e.preventDefault()
                next()
              }}
            >
              Next
              <IconArrowRight />
            </Button>
          )}
        </PinnedDialogFooter>
      </fetcher.Form>
    </>
  )
}

/** "That's 2 years 3 months." once both dates are picked, counting the first and last months. */
function Duration({ dates }: { dates: Dates }) {
  const today = useToday()
  if (!dates.start || !dates.end) return null
  const end: YearMonth =
    dates.end === PRESENT ? { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 } : dates.end
  const months = monthIndex(end) - monthIndex(dates.start) + 1
  if (months < 1) return null
  const years = Math.floor(months / 12)
  const rest = months % 12
  const parts = [
    years > 0 && `${years} ${years === 1 ? "year" : "years"}`,
    rest > 0 && `${rest} ${rest === 1 ? "month" : "months"}`,
  ].filter(Boolean)
  return (
    <p role="status" className="rounded-xl bg-muted/50 px-3 py-2 text-sm">
      {dates.end === PRESENT ? "So far, that's " : "That's "}
      <span className="font-medium">{parts.join(" ")}</span>.
    </p>
  )
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}
