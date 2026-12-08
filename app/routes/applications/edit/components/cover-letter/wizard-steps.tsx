import { useId, useMemo } from "react"

import { Field } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import { Toggle } from "~/components/ui/toggle"
import { COVER_LETTER_LIMITS, FOUND_VIA, ONSITE, type CoverLetterAnswers, type LinePick } from "~/lib/cover-letter"
import { rankForNeed, type GapHint } from "~/lib/cover-letter-hints"
import type { Profile } from "~/lib/db/profile.server"
import { useT } from "~/lib/i18n"
import { LinePicker, pickLine, type LineSource } from "./line-pick"

/**
 * The questionnaire's screens (About you lives elsewhere), one per part of
 * SKILL.md's template: the opening (Why this job), body paragraph 1 (Your
 * strongest match) and body paragraph 2 (What else you bring). Questions offer
 * what Anvil suggests, with a box for the user's own words.
 */

type StepProps = {
  answers: CoverLetterAnswers
  onChange: (patch: Partial<CoverLetterAnswers>) => void
}

type Chip = { value: string; label: string; badge?: string }

/** More than this many picks gets a gentle note, not a limit. */
const LEADS = 2

/**
 * A set of chips. Multiple picks keep their order and show it once there's more
 * than one; `single` makes it a choice of one (pick again to clear it).
 */
function ChipGroup({
  label,
  chips,
  picked,
  onChange,
  single = false,
  note,
}: {
  label: string
  chips: Chip[]
  picked: string[]
  onChange: (next: string[]) => void
  single?: boolean
  /** Shown when more than two are picked. */
  note?: string
}) {
  const labelId = useId()
  const toggle = (value: string, on: boolean) =>
    onChange(on ? (single ? [value] : [...picked, value]) : picked.filter((v) => v !== value))

  return (
    <div className="flex flex-col gap-2">
      <p id={labelId} className="text-sm font-medium">
        {label}
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {chips.map((chip) => {
          const order = picked.indexOf(chip.value)
          return (
            <Toggle
              key={chip.value}
              variant="outline"
              pressed={order >= 0}
              onPressedChange={(on) => toggle(chip.value, on)}
              className="h-auto min-h-8 max-w-full justify-start gap-2 py-1.5 text-left font-normal whitespace-normal data-pressed:border-primary data-pressed:bg-primary/10 data-pressed:text-foreground"
            >
              {!single && picked.length > 1 && order >= 0 && (
                <span
                  aria-hidden
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums"
                >
                  {order + 1}
                </span>
              )}
              <span className="min-w-0">{chip.label}</span>
              {chip.badge && <span className="shrink-0 text-xs text-muted-foreground">{chip.badge}</span>}
            </Toggle>
          )
        })}
      </div>
      {note && picked.length > LEADS && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** Bordered on the page, like the mockup, rather than the filled default. */
const FIELD = "rounded-[10px] border-input bg-transparent dark:bg-input/30"

function TextBox({
  label,
  value,
  onChange,
  placeholder,
  rows = 2,
  max = COVER_LETTER_LIMITS.answer,
}: {
  label: string
  value: string | null
  onChange: (value: string | null) => void
  placeholder?: string
  rows?: number
  max?: number
}) {
  return (
    <Field label={label}>
      {(id) => (
        <Textarea
          id={id}
          rows={rows}
          maxLength={max}
          placeholder={placeholder}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
          className={FIELD}
        />
      )}
    </Field>
  )
}

/** Keeps picks from before (say, a duty from an earlier version of the posting) so they can be unpicked. */
function withPicked(chips: Chip[], picked: string[], label = (v: string) => v): Chip[] {
  const known = new Set(chips.map((c) => c.value))
  return [...chips, ...picked.filter((v) => !known.has(v)).map((v) => ({ value: v, label: label(v) }))]
}

export function WhyStep({ answers, onChange, company, duties }: StepProps & { company: string; duties: string[] }) {
  const t = useT()
  const roleChips = withPicked(
    duties.map((d) => ({ value: d, label: d })),
    answers.roleParts,
  )
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <ChipGroup
          single
          label={t("coverLetter.why.found", { company })}
          chips={FOUND_VIA.map((v) => ({ value: v, label: t(`coverLetter.why.foundVia.${v}`) }))}
          picked={answers.foundVia ? [answers.foundVia] : []}
          onChange={([v]) => {
            const foundVia = (v as CoverLetterAnswers["foundVia"]) ?? null
            // The box below is the "Other" answer: picking a chip instead clears it.
            onChange(foundVia === "other" ? { foundVia } : { foundVia, foundStory: null })
          }}
        />
        {answers.foundVia === "other" && (
          <TextBox
            label={t("coverLetter.why.foundOther")}
            placeholder={t("coverLetter.why.foundOtherPlaceholder")}
            value={answers.foundStory}
            onChange={(foundStory) => onChange({ foundStory })}
          />
        )}
      </div>
      <div className="flex flex-col gap-3">
        {roleChips.length > 0 && (
          <ChipGroup
            label={t("coverLetter.why.roleParts")}
            note={t("coverLetter.leadsNote")}
            chips={roleChips}
            picked={answers.roleParts}
            onChange={(roleParts) => onChange({ roleParts })}
          />
        )}
        <TextBox
          label={t(roleChips.length > 0 ? "coverLetter.why.roleWhy" : "coverLetter.why.roleWhyAlone")}
          value={answers.roleWhy}
          onChange={(roleWhy) => onChange({ roleWhy })}
        />
      </div>
    </div>
  )
}

/**
 * Body paragraph 1, SKILL.md's "Direct Match": [Their Need] + [Your Exact
 * Experience] + [Specific Result], asked in that order.
 */
export function MatchStep({
  answers,
  onChange,
  source,
  requirements,
  duties,
  resume,
}: StepProps & { source: LineSource; requirements: string[]; duties: string[]; resume: Profile }) {
  const t = useT()
  const experienceId = useId()
  // A posting with no requirements section still has duties to answer.
  const needs = requirements.length > 0 ? requirements : duties
  const chips = withPicked(
    needs.map((n) => ({ value: n, label: n })),
    answers.need ? [answers.need] : [],
  )
  // The lines closest to the chosen requirement come first.
  const ranked = useMemo(
    () => rankForNeed(source.candidates, answers.need, resume),
    [source.candidates, answers.need, resume],
  )

  /** Sets body 1's experience. Taking body 2's line swaps the two, so neither's text is lost. */
  const setMatch = (match: LinePick | null, patch: Partial<CoverLetterAnswers> = {}) => {
    if (match?.bullet && match.bullet === answers.extra?.bullet) {
      onChange({ ...patch, match: answers.extra, extra: answers.match?.bullet ? answers.match : null })
    } else {
      onChange({ ...patch, match })
    }
  }

  /** A new requirement also changes the suggested line, unless the user picked or wrote their own. */
  const chooseNeed = (need: string | null) => {
    const { bullet, happened } = answers.match ?? {}
    const suggested =
      bullet && bullet === ranked.lines[0]?.text && (!happened || happened === source.notes[bullet.trim()])
    const next = rankForNeed(source.candidates, need, resume)
    if (suggested && next.matched > 0 && next.lines[0].text !== bullet) {
      setMatch(pickLine(next.lines[0].text, source.notes), { need })
    } else {
      onChange({ need })
    }
  }
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">{t("coverLetter.match.intro")}</p>
      {chips.length > 0 && (
        <ChipGroup
          single
          label={t(requirements.length > 0 ? "coverLetter.match.need" : "coverLetter.match.needDuty")}
          chips={chips}
          picked={answers.need ? [answers.need] : []}
          onChange={([need]) => chooseNeed(need ?? null)}
        />
      )}
      <section aria-labelledby={experienceId} className="flex flex-col gap-3">
        <h3 id={experienceId} className="text-sm font-medium">
          {t("coverLetter.match.experience")}
        </h3>
        {answers.need && source.candidates.length > 0 && (
          <p aria-live="polite" className="-mt-2 text-sm text-muted-foreground">
            {t(ranked.matched > 0 ? "coverLetter.match.closestFirst" : "coverLetter.match.noneMention")}
          </p>
        )}
        <LinePicker
          allowOwn
          value={answers.match}
          onChange={(match) => setMatch(match)}
          source={{ ...source, candidates: ranked.lines }}
          exclude={null}
          empty={t(source.candidates.length ? "coverLetter.line.empty" : "coverLetter.match.nothing")}
          resultHint={t("coverLetter.match.resultHint")}
        />
      </section>
    </div>
  )
}

/**
 * Body paragraph 2, SKILL.md's "Broader Value + Gap Handling": another skill
 * they'd want, then the gaps the user chooses to address, and on-site work.
 */
export function ExtraStep({
  answers,
  onChange,
  source,
  gaps,
  onsite,
}: StepProps & { source: LineSource; gaps: GapHint[]; onsite: boolean }) {
  const t = useT()
  const skillId = useId()
  const chips = withPicked(
    gaps.map((g) => ({
      value: g.label,
      label: g.label,
      badge: g.level === "preferred" ? t("coverLetter.gaps.preferred") : undefined,
    })),
    answers.gaps,
  )
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">{t("coverLetter.extra.intro")}</p>
      <section aria-labelledby={skillId} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 id={skillId} className="text-sm font-medium">
            {t("coverLetter.extra.skill")}
          </h3>
          <p className="text-sm text-muted-foreground">{t("coverLetter.extra.skillHint")}</p>
        </div>
        <LinePicker
          value={answers.extra}
          onChange={(extra) => onChange({ extra })}
          source={source}
          exclude={answers.match?.bullet ?? null}
          empty={t("coverLetter.extra.empty")}
          resultHint={t("coverLetter.extra.resultHint")}
        />
      </section>
      <div className="flex flex-col gap-6 border-t pt-5">
        {chips.length > 0 ? (
          <div className="flex flex-col gap-3">
            <ChipGroup
              label={t("coverLetter.gaps.question")}
              note={t("coverLetter.gaps.note")}
              chips={chips}
              picked={answers.gaps}
              onChange={(next) => onChange({ gaps: next })}
            />
            {answers.gaps.length > 0 && (
              <TextBox
                label={t("coverLetter.gaps.how")}
                value={answers.gapsHow}
                onChange={(gapsHow) => onChange({ gapsHow })}
              />
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("coverLetter.gaps.none")}</p>
        )}
        {(onsite || answers.onsite) && (
          <ChipGroup
            single
            label={t("coverLetter.gaps.onsite")}
            chips={ONSITE.map((v) => ({ value: v, label: t(`coverLetter.gaps.onsiteChoices.${v}`) }))}
            picked={answers.onsite ? [answers.onsite] : []}
            onChange={([v]) => onChange({ onsite: (v as CoverLetterAnswers["onsite"]) ?? null })}
          />
        )}
      </div>
    </div>
  )
}

/** Who the letter is for: a referral (SKILL.md: lead with it) and the reader's name. Shown on the Write step. */
export function WhoFor({ answers, onChange }: StepProps) {
  const t = useT()
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">{t("coverLetter.words.who")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("coverLetter.words.referral")}>
            {(id) => (
              <Input
                id={id}
                maxLength={COVER_LETTER_LIMITS.shortAnswer}
                placeholder={t("coverLetter.words.referralPlaceholder")}
                value={answers.referral ?? ""}
                onChange={(e) => onChange({ referral: e.target.value || null })}
                className={FIELD}
              />
            )}
          </Field>
          <Field label={t("coverLetter.words.recipient")}>
            {(id) => (
              <Input
                id={id}
                maxLength={COVER_LETTER_LIMITS.shortAnswer}
                placeholder={t("coverLetter.words.recipientPlaceholder")}
                value={answers.recipient ?? ""}
                onChange={(e) => onChange({ recipient: e.target.value || null })}
                className={FIELD}
              />
            )}
          </Field>
        </div>
      </fieldset>
    </div>
  )
}
