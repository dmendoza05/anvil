import { useCallback, useState } from "react"
import { IconPencil } from "@tabler/icons-react"

import { AboutYouForm, AboutYouSummary } from "~/components/about-you-form"
import { Button } from "~/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import {
  COMPANY_STAGES,
  INDUSTRIES,
  OPENINGS,
  SCENARIOS,
  type AboutYou,
  type Approach,
  type CoverLetterAnswers,
} from "~/lib/cover-letter"
import type { StepId } from "./steps"

/**
 * The last screen before writing: the answers at a glance, each with a way back
 * to change it, About you (editable in place), and the approach Anvil guessed.
 */
export function ReviewStep({
  answers,
  onChange,
  approach,
  aboutYou,
  applicationPath,
  goTo,
}: {
  answers: CoverLetterAnswers
  onChange: (patch: Partial<CoverLetterAnswers>) => void
  /** Anvil's guess with the user's changes applied. */
  approach: Approach
  aboutYou: AboutYou | null
  /** Where About you edits post: this application's page. */
  applicationPath: string
  goTo: (step: StepId) => void
}) {
  const [editingAbout, setEditingAbout] = useState(false)
  const doneEditingAbout = useCallback(() => setEditingAbout(false), [])

  const rows: { step: StepId; label: string; value: React.ReactNode; missing?: boolean }[] = [
    {
      step: "why-company",
      label: "Why this company",
      value: answers.whyCompany ?? "Not answered yet: the letter needs this.",
      missing: !answers.whyCompany,
    },
    { step: "why-company", label: "Their product", value: answers.usesProduct ?? "Not mentioned" },
    {
      step: "best-match",
      label: "Your best match",
      value: answers.strengths.length ? (
        <ul className="list-disc space-y-1 pl-4">
          {answers.strengths.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      ) : (
        "None picked: the letter picks from your resume."
      ),
    },
    {
      step: "gaps",
      label: "Gaps to address",
      value: answers.gaps.length
        ? answers.gaps.map((g) => (g.response ? `${g.keyword}: ${g.response}` : g.keyword)).join("; ")
        : "None",
    },
    {
      step: "recipient",
      label: "Greeting",
      value: answers.recipientName
        ? `Dear ${answers.recipientName}${answers.recipientTitle ? ` (${answers.recipientTitle})` : ""}`
        : "Dear Hiring Manager",
    },
    {
      step: "recipient",
      label: "Referral",
      value: answers.referral
        ? [answers.referral.name, answers.referral.relation].filter(Boolean).join(", ")
        : "None",
    },
  ]

  return (
    <div className="flex flex-col gap-8">
      <dl className="flex flex-col divide-y rounded-xl border text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3 sm:flex-nowrap">
            <dt className="w-full shrink-0 text-muted-foreground sm:w-32">{row.label}</dt>
            <dd className={`min-w-0 flex-1 break-words ${row.missing ? "text-destructive" : ""}`}>{row.value}</dd>
            <Button variant="ghost" size="xs" onClick={() => goTo(row.step)} aria-label={`Change ${row.label}`}>
              Change
            </Button>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-medium">About you</h3>
          {!editingAbout && (
            <Button variant="ghost" size="xs" onClick={() => setEditingAbout(true)}>
              <IconPencil />
              Edit
            </Button>
          )}
        </div>
        {editingAbout ? (
          <div className="rounded-xl border p-4">
            <p className="mb-4 text-sm text-muted-foreground">Changes apply to every cover letter you write from now on.</p>
            <AboutYouForm initial={aboutYou} action={applicationPath} onDone={doneEditingAbout} />
          </div>
        ) : aboutYou ? (
          <AboutYouSummary about={aboutYou} />
        ) : (
          <p className="text-sm text-muted-foreground">Not filled in: the letter uses a neutral, professional voice.</p>
        )}
      </section>

      <ApproachPicker approach={approach} overrides={answers.approach} onChange={(next) => onChange({ approach: next })} />
    </div>
  )
}

const STAGE_ITEMS = { ...COMPANY_STAGES, none: "Not sure" }

function ApproachPicker({
  approach,
  overrides,
  onChange,
}: {
  approach: Approach
  overrides: Partial<Approach>
  onChange: (next: Partial<Approach>) => void
}) {
  const set = <K extends keyof Approach>(key: K, value: Approach[K]) => onChange({ ...overrides, [key]: value })
  const changed = Object.keys(overrides).length > 0

  const fields: { key: keyof Approach; label: string; items: Record<string, string>; value: string }[] = [
    { key: "industry", label: "Tone for the industry", items: INDUSTRIES, value: approach.industry },
    { key: "stage", label: "Company", items: STAGE_ITEMS, value: approach.stage ?? "none" },
    { key: "scenario", label: "You and this role", items: SCENARIOS, value: approach.scenario },
    { key: "opening", label: "Opening", items: OPENINGS, value: approach.opening },
  ]

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-medium">{changed ? "Approach" : "Anvil assumed"}</h3>
        {changed && (
          <button
            type="button"
            className="text-xs text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => onChange({})}
          >
            Use Anvil's guess
          </button>
        )}
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">
        From the posting and your answers. The writer follows what you set here and decides the rest.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <label key={field.key} className="flex flex-col gap-1.5 text-sm">
            <span className="flex items-center gap-1.5">
              {field.label}
              {field.key in overrides && <span className="text-xs text-muted-foreground">(changed)</span>}
            </span>
            <Select
              value={field.value}
              items={field.items}
              onValueChange={(value) => {
                if (!value) return
                set(field.key, (field.key === "stage" && value === "none" ? null : value) as Approach[typeof field.key])
              }}
            >
              <SelectTrigger className="w-full" aria-label={field.label}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(field.items).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ))}
      </div>
    </section>
  )
}
