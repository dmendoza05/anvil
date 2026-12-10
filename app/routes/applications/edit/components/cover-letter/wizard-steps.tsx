import { useId } from "react"

import { Field } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import { Toggle } from "~/components/ui/toggle"
import {
  COVER_LETTER_LIMITS,
  DRAW_ON_GROUPS,
  FOUND_VIA,
  ONSITE,
  type CoverLetterAnswers,
  type DrawOn,
} from "~/lib/cover-letter"
import type { SkillNoteForLetter } from "~/lib/cover-letter-draw-on"
import type { GapHint } from "~/lib/cover-letter-hints"
import { SkillExplanations } from "./skill-explanations"
import { useT } from "~/lib/i18n"

/**
 * The questionnaire's screens (About you lives elsewhere), one per part of
 * SKILL.md's template: the opening (Why this job), body paragraph 1 (Your
 * strongest match) and body paragraph 2 (What else you bring). The body
 * paragraphs ask for the user's own stories, without resume lines to lean on.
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
  stacked = false,
  note,
}: {
  label: string
  chips: Chip[]
  picked: string[]
  onChange: (next: string[]) => void
  single?: boolean
  /** One full-width chip per row, for long options (a posting's requirements, achievements) that are hard to scan side by side. */
  stacked?: boolean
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
      <div role="group" aria-labelledby={labelId} className={stacked ? "flex flex-col gap-2" : "flex flex-wrap gap-2"}>
        {chips.map((chip) => {
          const order = picked.indexOf(chip.value)
          return (
            <Toggle
              key={chip.value}
              variant="outline"
              pressed={order >= 0}
              onPressedChange={(on) => toggle(chip.value, on)}
              className={`h-auto min-h-8 max-w-full justify-start gap-2 py-1.5 text-left font-normal whitespace-normal data-pressed:border-primary data-pressed:bg-primary/10 data-pressed:text-foreground ${stacked ? "w-full py-2 leading-snug" : ""}`}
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
  hint,
  value,
  onChange,
  placeholder,
  rows = 2,
  max = COVER_LETTER_LIMITS.answer,
}: {
  label: string
  /** Stays in view under the label while they type. */
  hint?: string
  value: string | null
  onChange: (value: string | null) => void
  placeholder?: string
  rows?: number
  max?: number
}) {
  const hintId = useId()
  return (
    <Field label={label}>
      {(id) => (
        <>
          {hint && (
            <p id={hintId} className="text-sm text-muted-foreground">
              {hint}
            </p>
          )}
          <Textarea
            id={id}
            aria-describedby={hint ? hintId : undefined}
            rows={rows}
            maxLength={max}
            placeholder={placeholder}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value || null)}
            className={FIELD}
          />
        </>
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
            stacked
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

/** Which resume facts the letter should lean on, one set of chips per kind. */
export function DrawOnStep({
  answers,
  onChange,
  options,
  skillNotes,
}: StepProps & { options: DrawOn; skillNotes: Record<string, SkillNoteForLetter> }) {
  const t = useT()
  const picked = answers.drawOn ?? { roles: [], projects: [], education: [], skills: [], other: [] }
  const groups = DRAW_ON_GROUPS.map((group) => ({
    group,
    chips: withPicked(
      options[group].map((v) => ({ value: v, label: v })),
      picked[group],
    ),
  })).filter((g) => g.chips.length > 0)

  if (groups.length === 0) return <p className="text-sm text-muted-foreground">{t("coverLetter.drawOn.none")}</p>
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">{t("coverLetter.drawOn.intro")}</p>
      {groups.map(({ group, chips }) => (
        <div key={group} className="flex flex-col gap-3">
          <ChipGroup
            label={t(`coverLetter.drawOn.${group}`)}
            chips={chips}
            picked={picked[group]}
            onChange={(next) => onChange({ drawOn: { ...picked, [group]: next } })}
          />
          {group === "skills" && <SkillExplanations skills={picked.skills} notes={skillNotes} />}
        </div>
      ))}
    </div>
  )
}

/**
 * Body paragraph 1, SKILL.md's "Direct Match": [Their Need] + [Your Exact
 * Experience] + [Specific Result]: the need, then their story of meeting it.
 */
export function MatchStep({
  answers,
  onChange,
  requirements,
  duties,
  stories,
  picked,
}: StepProps & {
  requirements: string[]
  duties: string[]
  /** The base letter's achievements: `value` is the id a pick saves. */
  stories: { value: string; label: string }[]
  picked: string | null
}) {
  const t = useT()
  // A posting with no requirements section still has duties to answer.
  const needs = requirements.length > 0 ? requirements : duties
  const chips = withPicked(
    needs.map((n) => ({ value: n, label: n })),
    answers.need ? [answers.need] : [],
  )
  return (
    <div className="flex flex-col gap-6">
      {chips.length > 0 && (
        <ChipGroup
          single
          stacked
          label={t(requirements.length > 0 ? "coverLetter.match.need" : "coverLetter.match.needDuty")}
          chips={chips}
          picked={answers.need ? [answers.need] : []}
          onChange={([need]) => onChange({ need: need ?? null })}
        />
      )}
      {stories.length > 0 && (
        <ChipGroup
          single
          stacked
          label={t("coverLetter.match.baseStory")}
          chips={stories}
          picked={picked ? [picked] : []}
          onChange={([baseStory]) => onChange({ baseStory: baseStory ?? null })}
        />
      )}
      <TextBox
        label={t(chips.length > 0 ? "coverLetter.match.story" : "coverLetter.match.storyNoPick")}
        hint={t(stories.length > 0 ? "coverLetter.match.baseHint" : "coverLetter.match.storyHint")}
        rows={6}
        max={COVER_LETTER_LIMITS.happened}
        value={answers.match}
        onChange={(match) => onChange({ match })}
      />
    </div>
  )
}

/**
 * Body paragraph 2, SKILL.md's "Broader Value + Gap Handling": what the resume
 * doesn't say, then the gaps the user chooses to address, and on-site work.
 */
export function ExtraStep({
  answers,
  onChange,
  gaps,
  onsite,
  stories,
  picked,
  newerSkills,
  degreeGaps,
}: StepProps & {
  gaps: GapHint[]
  /** Skills the posting asks for that the user rated 1-2. */
  newerSkills: string[]
  /** Required degrees their education doesn't show. */
  degreeGaps: string[]
  onsite: boolean
  /** The saved achievements other than body 1's, closest to the posting first. */
  stories: { value: string; label: string }[]
  /** Body 2's achievement: the one picked, else the next closest. */
  picked: string | null
}) {
  const t = useT()
  const chips = withPicked(
    [
      ...degreeGaps.map((label) => ({ value: label, label })),
      ...gaps.map((g) => ({
        value: g.label,
        label: g.label,
        badge: g.level === "preferred" ? t("coverLetter.gaps.preferred") : undefined,
      })),
      ...newerSkills.map((label) => ({ value: label, label, badge: t("coverLetter.gaps.newer") })),
    ].filter((chip, i, all) => all.findIndex((c) => c.value.toLowerCase() === chip.value.toLowerCase()) === i),
    answers.gaps,
  )
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">{t("coverLetter.extra.intro")}</p>
      {stories.length > 0 && (
        <ChipGroup
          single
          stacked
          label={t("coverLetter.extra.secondStory")}
          chips={stories}
          picked={picked ? [picked] : []}
          onChange={([secondBaseStory]) => onChange({ secondBaseStory: secondBaseStory ?? null })}
        />
      )}
      <TextBox
        label={t("coverLetter.extra.story")}
        hint={stories.length > 0 ? t("coverLetter.extra.baseHint") : undefined}
        rows={4}
        max={COVER_LETTER_LIMITS.happened}
        value={answers.extra}
        onChange={(extra) => onChange({ extra })}
      />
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
