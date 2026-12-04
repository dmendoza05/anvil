import { useId } from "react"

import { Field } from "~/components/resume-section/entry-card"
import { Badge } from "~/components/ui/badge"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Switch } from "~/components/ui/switch"
import { Textarea } from "~/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import { COVER_LETTER_LIMITS, type CoverLetterAnswers } from "~/lib/cover-letter"
import type { Keyword, RankedBullet } from "~/lib/job-match"

/** The wizard's question screens (About you and Review live elsewhere). Each edits the answers it owns. */

type StepProps = {
  answers: CoverLetterAnswers
  onChange: (patch: Partial<CoverLetterAnswers>) => void
}

const chipPressed = "data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"

export function WhyCompanyStep({ answers, onChange, company }: StepProps & { company: string }) {
  return (
    <div className="flex flex-col gap-5">
      <Field
        label={`What caught your attention about ${company}?`}
        hint="A sentence or two in your own words. Anvil uses only what you write here and what's in the posting."
      >
        {(id) => (
          <Textarea
            id={id}
            rows={4}
            autoFocus
            maxLength={COVER_LETTER_LIMITS.answer}
            placeholder="e.g. Their move into real-time payments, the open-source tools their team publishes, how they talk about customers in the posting…"
            value={answers.whyCompany ?? ""}
            onChange={(e) => onChange({ whyCompany: e.target.value || null })}
          />
        )}
      </Field>
      <Field
        label="Do you use their product? (optional)"
        hint="If you do, say what for. Being a customer is a strong opening."
      >
        {(id) => (
          <Input
            id={id}
            maxLength={COVER_LETTER_LIMITS.shortAnswer}
            placeholder="e.g. I've used their app to plan every trip for three years"
            value={answers.usesProduct ?? ""}
            onChange={(e) => onChange({ usesProduct: e.target.value || null })}
          />
        )}
      </Field>
    </div>
  )
}

export function BestMatchStep({ answers, onChange, candidates }: StepProps & { candidates: RankedBullet[] }) {
  // Picks from before the resume changed stay listed, so they can be unpicked.
  const known = new Set(candidates.map((c) => c.text))
  const items: RankedBullet[] = [
    ...answers.strengths
      .filter((s) => !known.has(s))
      .map((text) => ({ text, source: "Picked earlier (no longer on this resume)", roleIndex: null, terms: [], score: 0 })),
    ...candidates,
  ]
  const full = answers.strengths.length >= COVER_LETTER_LIMITS.maxStrengths

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Your resume has no bullets or project descriptions yet, so there's nothing to pick. The letter will lean on your
        other answers; add accomplishments to your experience for a stronger one.
      </p>
    )
  }

  const toggle = (text: string, on: boolean) =>
    onChange({ strengths: on ? [...answers.strengths, text] : answers.strengths.filter((s) => s !== text) })

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Pick 1–{COVER_LETTER_LIMITS.maxStrengths}. Anvil picked the top {Math.min(2, candidates.length)}; change them if
        you'd lead with something else.
      </p>
      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const checked = answers.strengths.includes(item.text)
          return (
            <li key={item.text}>
              <Label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 font-normal leading-snug has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-disabled:cursor-not-allowed has-data-disabled:opacity-60">
                <Checkbox
                  className="mt-0.5"
                  checked={checked}
                  disabled={!checked && full}
                  onCheckedChange={(on) => toggle(item.text, on)}
                />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm">{item.text}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {item.source}
                    {item.terms.slice(0, 4).map((t) => (
                      <Badge key={t} variant="secondary" className="font-normal">
                        {t}
                      </Badge>
                    ))}
                  </span>
                </span>
              </Label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function GapsStep({ answers, onChange, missing }: StepProps & { missing: Keyword[] }) {
  const terms = [...new Set([...answers.gaps.map((g) => g.keyword), ...missing.map((k) => k.term)])]
  const picked = answers.gaps.map((g) => g.keyword)
  const full = picked.length >= COVER_LETTER_LIMITS.maxGaps

  if (terms.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Your resume names every keyword Anvil found in the posting, so there's nothing to address. Continue.
      </p>
    )
  }

  const setPicked = (next: string[]) =>
    onChange({
      gaps: next
        .slice(0, COVER_LETTER_LIMITS.maxGaps)
        .map((keyword) => answers.gaps.find((g) => g.keyword === keyword) ?? { keyword, response: null }),
    })
  const setResponse = (keyword: string, response: string) =>
    onChange({ gaps: answers.gaps.map((g) => (g.keyword === keyword ? { ...g, response: response || null } : g)) })

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <p id="gap-terms" className="text-sm text-muted-foreground">
          Missing from your resume, most important first. Pick up to {COVER_LETTER_LIMITS.maxGaps} to address, or none.
        </p>
        <ToggleGroup
          multiple
          variant="outline"
          size="sm"
          aria-labelledby="gap-terms"
          value={picked}
          onValueChange={(next) => setPicked(next as string[])}
          className="flex w-full flex-wrap"
        >
          {terms.map((term) => (
            <ToggleGroupItem key={term} value={term} disabled={full && !picked.includes(term)} className={chipPressed}>
              {term}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {answers.gaps.map((gap) => (
        <Field
          key={gap.keyword}
          label={`How would you address ${gap.keyword}? (optional)`}
          hint="Something related you've done, or how you're learning it. Leave it empty and the letter points to transferable experience from your resume."
        >
          {(id) => (
            <Input
              id={id}
              maxLength={COVER_LETTER_LIMITS.answer}
              placeholder="e.g. I've used it in side projects and I'm working through the official course"
              value={gap.response ?? ""}
              onChange={(e) => setResponse(gap.keyword, e.target.value)}
            />
          )}
        </Field>
      ))}
    </div>
  )
}

export function RecipientStep({ answers, onChange }: StepProps) {
  const referralId = useId()
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Hiring manager's name (optional)" hint="Leave it empty for “Dear Hiring Manager,”.">
          {(id) => (
            <Input
              id={id}
              maxLength={COVER_LETTER_LIMITS.shortAnswer}
              placeholder="e.g. Priya Shah"
              value={answers.recipientName ?? ""}
              onChange={(e) => onChange({ recipientName: e.target.value || null })}
            />
          )}
        </Field>
        <Field label="Their title (optional)">
          {(id) => (
            <Input
              id={id}
              maxLength={COVER_LETTER_LIMITS.shortAnswer}
              placeholder="e.g. Engineering Manager"
              value={answers.recipientTitle ?? ""}
              onChange={(e) => onChange({ recipientTitle: e.target.value || null })}
            />
          )}
        </Field>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border p-4">
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor={referralId} className="flex flex-col items-start gap-0.5">
            <span>Someone referred me</span>
            <span className="text-xs font-normal text-muted-foreground">Someone at the company suggested you apply.</span>
          </Label>
          <Switch
            id={referralId}
            checked={answers.referral !== null}
            onCheckedChange={(on) => onChange({ referral: on ? { name: "", relation: null } : null })}
          />
        </div>
        {answers.referral && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Their name">
              {(id) => (
                <Input
                  id={id}
                  autoFocus
                  maxLength={COVER_LETTER_LIMITS.shortAnswer}
                  placeholder="e.g. Sam Lee on the platform team"
                  value={answers.referral?.name ?? ""}
                  onChange={(e) => onChange({ referral: { relation: null, ...answers.referral, name: e.target.value } })}
                />
              )}
            </Field>
            <Field label="How you know them (optional)">
              {(id) => (
                <Input
                  id={id}
                  maxLength={COVER_LETTER_LIMITS.shortAnswer}
                  placeholder="e.g. We worked together at Acme"
                  value={answers.referral?.relation ?? ""}
                  onChange={(e) =>
                    onChange({ referral: { name: "", ...answers.referral, relation: e.target.value || null } })
                  }
                />
              )}
            </Field>
          </div>
        )}
      </div>
    </div>
  )
}
