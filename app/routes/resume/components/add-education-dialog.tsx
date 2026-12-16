import { useEffect, useId, useState } from "react"
import { Link, useFetcher } from "react-router"
import { IconArrowRight, IconCheck, IconPlus } from "@tabler/icons-react"
import { cn } from "cn"

import { CustomFieldsInput } from "~/components/custom-fields"
import { useToday } from "~/components/date-picker"
import { MonthPicker } from "~/components/month-picker"
import { CloseGuardProvider, useCloseGuard, useCloseGuardBusy, useCloseGuardDirty, useCloseGuardSaved } from "~/components/close-guard"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import {
  EDUCATION_KINDS,
  FIELDS_OF_STUDY,
  OTHER_DEGREE,
  printDegree,
  type EducationKind,
} from "~/lib/education"
import { monthIndex, type YearMonth } from "~/lib/resume-dates"
import type { SectionAction } from "~/lib/resume-section-action.server"

/** How far ahead an expected graduation can be picked. */
const EXPECTED_YEARS_AHEAD = 8

/** Kinds of school that give a minor, and a GPA and honors worth printing. */
const HAS_MINOR: EducationKind[] = ["university", "community", "graduate"]
const HAS_GPA: EducationKind[] = ["university", "community", "graduate", "high-school"]

/**
 * "Add education", on the Resume page: a popup that adds one school through
 * the Education page's action. It starts from what kind of education it was,
 * which narrows the degree dropdown; the degree and field of study make the
 * text the resume prints ("B.S. in Computer Science"), or "Other" takes it
 * typed in full. Minor, GPA, honors and coursework are optional. New schools
 * go to the top unless unticked, since the list is most recent first. With
 * "Add another" ticked the form starts over for the next school; otherwise
 * saving closes the popup.
 */
export function AddEducationDialog({ hasSchools }: { hasSchools: boolean }) {
  const [open, setOpen] = useState(false)
  // Bumped each time the popup opens, so the form starts empty.
  const [round, setRound] = useState(0)

  const guard = useCloseGuard({
    open,
    onOpenChange: (next: boolean) => {
      if (next) setRound((n) => n + 1)
      setOpen(next)
    },
  })

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <IconPlus />
            Add education
          </Button>
        }
      />
      {/* The header, the footer and the link under it stay put; the fields scroll. */}
      <PinnedDialogContent
        className="sm:max-w-xl"
        note={
          <>
            <span>Edit, reorder and remove schools on the Education page.</span>
            <Link
              to="/education"
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            >
              Manage education
              <IconArrowRight className="size-3.5" />
            </Link>
          </>
        }
        {...guard.contentProps}
      >
        <CloseGuardProvider guard={guard}>
          <EducationForm key={round} hasSchools={hasSchools} onDone={() => setOpen(false)} />
        </CloseGuardProvider>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}

function EducationForm({ hasSchools, onDone }: { hasSchools: boolean; onDone: () => void }) {
  // Bumped each time the form starts over for another school.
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

  // Once a save goes through, close, or start over when adding another.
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
        <DialogTitle>Add education</DialogTitle>
        <DialogDescription>A degree, diploma, certificate or program you finished or are working on.</DialogDescription>
      </PinnedDialogHeader>

      <fetcher.Form
        method="post"
        action="/education"
        className="flex flex-1 flex-col"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          setPending(
            [form.get("degree"), form.get("institution")]
              .map((v) => String(v ?? "").trim())
              .filter(Boolean)
              .join(" at "),
          )
          fetcher.submit(form, { method: "post", action: "/education" })
        }}
      >
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="index" value="new" />
        {(first || !hasSchools) && <input type="hidden" name="position" value="first" />}

        <PinnedDialogBody>
          {saved.length > 0 && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm">
              <IconCheck className="size-4 shrink-0 text-primary" />
              <span>
                Added <span className="font-medium">{saved.at(-1)}</span>
                {saved.length > 1 && ` (${saved.length} schools so far)`}.
              </span>
            </p>
          )}

          <SchoolFields key={round} saving={saving} />

          {hasSchools && (
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={first} onCheckedChange={(checked) => setFirst(checked === true)} disabled={saving} />
              Put it at the top (it's my most recent education)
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
            <DialogClose render={<Button type="button" variant="ghost" disabled={saving} />}>
              {saved.length > 0 ? "Done" : "Cancel"}
            </DialogClose>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Add to education"}
            </Button>
          </div>
        </PinnedDialogFooter>
      </fetcher.Form>
    </>
  )
}

/** The school's fields, empty. Remounted (by key) to start over. */
function SchoolFields({ saving }: { saving: boolean }) {
  const id = useId()
  const today = useToday()
  const thisMonth: YearMonth = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 }
  // The dropdowns and the month picker fire no input event: tell the popup's close guard.
  const markDirty = useCloseGuardDirty()

  const [kindValue, setKindValue] = useState<EducationKind>("university")
  const kind = EDUCATION_KINDS.find((k) => k.value === kindValue) ?? EDUCATION_KINDS[0]
  const [degreeValue, setDegreeValue] = useState(kind.degrees[0].value)
  const [field, setField] = useState("")
  const [otherDegree, setOtherDegree] = useState("")
  const [graduated, setGraduated] = useState<YearMonth | null>(null)
  const [expected, setExpected] = useState(false)

  const option = kind.degrees.find((d) => d.value === degreeValue)
  const isOther = degreeValue === OTHER_DEGREE
  const degree = isOther ? otherDegree.trim() : option ? printDegree(option, field) : ""
  const showField = !isOther && option?.field !== "none"

  const kindItems = EDUCATION_KINDS.map((k) => ({ value: k.value, label: k.label }))
  const degreeItems = [
    ...kind.degrees.map((d) => ({ value: d.value, label: d.label })),
    { value: OTHER_DEGREE, label: "Other (type it in)" },
  ]

  return (
    <>
      <input type="hidden" name="degree" value={degree} />
      {expected && <input type="hidden" name="expected" value="on" />}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${id}-kind`} label="Kind of education" className="sm:col-span-2">
          <Select
            items={kindItems}
            value={kindValue}
            onValueChange={(value) => {
              const next = EDUCATION_KINDS.find((k) => k.value === value)
              if (!next) return
              markDirty()
              setKindValue(next.value)
              setDegreeValue(next.degrees[0].value)
            }}
            disabled={saving}
          >
            <SelectTrigger id={`${id}-kind`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {kindItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field id={`${id}-school`} label="School" className="sm:col-span-2">
          <Input
            id={`${id}-school`}
            name="institution"
            required
            maxLength={200}
            placeholder={kind.schoolPlaceholder}
            autoComplete="off"
            autoFocus
            readOnly={saving}
          />
        </Field>

        <Field id={`${id}-degree`} label="Degree" className={cn(!showField && "sm:col-span-2")}>
          <Select
            items={degreeItems}
            value={degreeValue}
            onValueChange={(value) => {
              if (!value) return
              markDirty()
              setDegreeValue(value)
            }}
            disabled={saving}
          >
            <SelectTrigger id={`${id}-degree`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {degreeItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {showField && (
          <Field id={`${id}-field`} label={kindValue === "bootcamp" ? "Program" : "Field of study"}>
            <Input
              id={`${id}-field`}
              list={`${id}-fields`}
              value={field}
              onChange={(e) => setField(e.target.value)}
              maxLength={150}
              placeholder={kindValue === "bootcamp" ? "Full-Stack Web Development" : "Computer Science"}
              autoComplete="off"
              readOnly={saving}
            />
            <datalist id={`${id}-fields`}>
              {FIELDS_OF_STUDY.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </Field>
        )}

        {isOther && (
          <Field id={`${id}-other`} label="Degree, as it should print" className="sm:col-span-2">
            <Input
              id={`${id}-other`}
              value={otherDegree}
              onChange={(e) => setOtherDegree(e.target.value)}
              maxLength={200}
              placeholder="B.S. in Computer Science"
              autoComplete="off"
              readOnly={saving}
            />
          </Field>
        )}

        {degree && (
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Prints as <span className="font-medium text-foreground">{degree}</span>
          </p>
        )}

        <Field id={`${id}-location`} label="Location">
          <Input id={`${id}-location`} name="location" maxLength={200} placeholder="Austin, TX" readOnly={saving} />
        </Field>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-date`}>{expected ? "Expected graduation" : "Graduated"}</Label>
          <MonthPicker
            id={`${id}-date`}
            name="date"
            value={graduated}
            onChange={(value) => {
              markDirty()
              setGraduated(value)
            }}
            max={expected ? { year: thisMonth.year + EXPECTED_YEARS_AHEAD, month: 11 } : undefined}
            placeholder="Pick a month"
            disabled={saving}
          />
          <Label className="flex items-center gap-2 text-sm font-normal">
            <Checkbox
              checked={expected}
              onCheckedChange={(checked) => {
                setExpected(checked === true)
                // A future month only makes sense while still studying.
                if (checked !== true && graduated && monthIndex(graduated) > monthIndex(thisMonth)) setGraduated(null)
              }}
              disabled={saving}
            />
            I'm still studying here
          </Label>
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium">
          Optional details <span className="font-normal text-muted-foreground">(printed under the school)</span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {HAS_MINOR.includes(kindValue) && (
            <Field id={`${id}-minor`} label="Minor">
              <Input id={`${id}-minor`} name="minor" maxLength={200} placeholder="Mathematics" autoComplete="off" readOnly={saving} />
            </Field>
          )}
          {HAS_GPA.includes(kindValue) && (
            <Field id={`${id}-gpa`} label="GPA" hint="Worth listing if it's 3.5 or higher.">
              <Input id={`${id}-gpa`} name="gpa" maxLength={20} placeholder="3.8/4.0" autoComplete="off" readOnly={saving} />
            </Field>
          )}
          {HAS_GPA.includes(kindValue) && (
            <Field id={`${id}-honors`} label="Honors" className="sm:col-span-2">
              <Input
                id={`${id}-honors`}
                name="honors"
                maxLength={200}
                placeholder="Magna cum laude, Dean's List"
                autoComplete="off"
                readOnly={saving}
              />
            </Field>
          )}
          <Field id={`${id}-coursework`} label="Relevant coursework" hint="Separated by commas." className="sm:col-span-2">
            <Input
              id={`${id}-coursework`}
              name="coursework"
              maxLength={1000}
              placeholder="Data Structures, Algorithms, Databases"
              autoComplete="off"
              readOnly={saving}
            />
          </Field>
        </div>
      </fieldset>

      <CustomFieldsInput disabled={saving} placeholder={{ label: "Thesis", value: "Faster graph queries on GPUs" }} />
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
