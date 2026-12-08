import { useEffect, useId, useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck, IconX } from "@tabler/icons-react"

import { Field } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import { Toggle } from "~/components/ui/toggle"
import {
  AVOID_SUGGESTIONS,
  COVER_LETTER_LIMITS,
  SKILL_CLOSING_WORDS,
  WHY_NOW_REASONS,
  type AboutYou,
  type WhyNowReason,
} from "~/lib/cover-letter"
import { sentences } from "~/lib/cover-letter-template-check"
import { useT } from "~/lib/i18n"

/**
 * About you: what the cover-letter questionnaire asks once and reuses in every
 * letter, all about how the user sounds: a writing sample (the letter copies
 * its style), why they're looking now, and words they'd never use. What
 * happened behind a resume line is that line's note, not part of About you. Used by
 * the questionnaire's first screen and the About you section of the Resume page.
 */

export const EMPTY_ABOUT_YOU: AboutYou = {
  writingSample: null,
  whyNow: [],
  whyNowNote: null,
  avoidWords: [],
  story: null,
}

/** Enough of a sample for the letter to copy its style. */
const ENOUGH_SENTENCES = 3

/** Shared by the sections: a heading, a hint, and what's inside. */
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 id={id} className="font-medium">
          {title}
        </h3>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

const CHIP =
  "h-auto min-h-8 max-w-full justify-start gap-2 py-1.5 text-left font-normal whitespace-normal data-pressed:border-primary data-pressed:bg-primary/10 data-pressed:text-foreground"

/** The About you questions, controlled: the parent keeps the value and saves it. */
export function AboutYouFields({ value, onChange }: { value: AboutYou; onChange: (next: AboutYou) => void }) {
  const t = useT()
  const set = (patch: Partial<AboutYou>) => onChange({ ...value, ...patch })

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">
        {t("aboutYou.intro")} {t("aboutYou.time")}
      </p>

      <WritingSample value={value.writingSample} onChange={(writingSample) => set({ writingSample })} />

      <Section title={t("aboutYou.whyNow.title")} hint={t("aboutYou.whyNow.hint")}>
        <div role="group" aria-label={t("aboutYou.whyNow.title")} className="flex flex-wrap gap-2">
          {(Object.keys(WHY_NOW_REASONS) as WhyNowReason[]).map((key) => {
            const on = value.whyNow.includes(key)
            return (
              <Toggle
                key={key}
                variant="outline"
                size="sm"
                pressed={on}
                disabled={!on && value.whyNow.length >= 3}
                onPressedChange={(next) =>
                  set({ whyNow: next ? [...value.whyNow, key] : value.whyNow.filter((r) => r !== key) })
                }
                className={CHIP}
              >
                {t(`aboutYou.reasons.${key}`)}
              </Toggle>
            )
          })}
        </div>
        <Field label={t("aboutYou.whyNow.note")}>
          {(id) => (
            <Textarea
              id={id}
              rows={2}
              maxLength={COVER_LETTER_LIMITS.story}
              placeholder={t("aboutYou.whyNow.notePlaceholder")}
              value={value.whyNowNote ?? ""}
              onChange={(e) => set({ whyNowNote: e.target.value || null })}
            />
          )}
        </Field>
      </Section>

      <AvoidWords value={value.avoidWords} onChange={(avoidWords) => set({ avoidWords })} />
    </div>
  )
}

/** A few sentences the user wrote: pasted, or written now from a prompt. */
function WritingSample({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  const t = useT()
  const [mode, setMode] = useState<"paste" | "prompt">("paste")
  const count = value ? sentences(value).length : 0

  return (
    <Section title={t("aboutYou.sample.title")} hint={t("aboutYou.sample.hint")}>
      <div role="group" aria-label={t("aboutYou.sample.title")} className="flex flex-wrap gap-2">
        {(["paste", "prompt"] as const).map((m) => (
          <Toggle
            key={m}
            variant="outline"
            size="sm"
            pressed={mode === m}
            onPressedChange={(on) => on && setMode(m)}
            className={CHIP}
          >
            {t(m === "paste" ? "aboutYou.sample.paste" : "aboutYou.sample.prompt")}
          </Toggle>
        ))}
      </div>
      <Field label={t(mode === "paste" ? "aboutYou.sample.pasteLabel" : "aboutYou.sample.promptLabel")}>
        {(id) => (
          <Textarea
            id={id}
            rows={4}
            maxLength={COVER_LETTER_LIMITS.writingSample}
            placeholder={t(mode === "paste" ? "aboutYou.sample.pastePlaceholder" : "aboutYou.sample.promptPlaceholder")}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value || null)}
          />
        )}
      </Field>
      <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground" aria-live="polite">
        <span>{t("aboutYou.sample.enough")}</span>
        {count > 0 && (
          <span
            className={`flex items-center gap-1 tabular-nums ${count >= ENOUGH_SENTENCES ? "text-emerald-700 dark:text-emerald-400" : ""}`}
          >
            {count >= ENOUGH_SENTENCES && <IconCheck className="size-3.5" aria-hidden />}
            {t("aboutYou.sample.count", { count })}
          </span>
        )}
      </p>
    </Section>
  )
}

/** Words the letter leaves out: suggested ones a click away, and the user's own. */
function AvoidWords({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const t = useT()
  const inputId = useId()
  const [draft, setDraft] = useState("")
  const suggestions: readonly string[] = AVOID_SUGGESTIONS
  const has = (word: string) => value.some((w) => w.toLowerCase() === word.toLowerCase())
  const own = value.filter((w) => !suggestions.some((s) => s.toLowerCase() === w.toLowerCase()))
  const full = value.length >= COVER_LETTER_LIMITS.maxAvoidWords
  // SKILL.md's closing lines keep their wording: say so for any word they use.
  const kept = value.filter((w) => SKILL_CLOSING_WORDS.has(w.toLowerCase()))

  const add = () => {
    const word = draft.trim().slice(0, COVER_LETTER_LIMITS.avoidWord)
    if (word && !has(word) && !full) onChange([...value, word])
    setDraft("")
  }

  return (
    <Section title={t("aboutYou.avoid.title")} hint={t("aboutYou.avoid.hint")}>
      <div role="group" aria-label={t("aboutYou.avoid.title")} className="flex flex-wrap gap-2">
        {suggestions.map((word) => (
          <Toggle
            key={word}
            variant="outline"
            size="sm"
            pressed={has(word)}
            disabled={!has(word) && full}
            onPressedChange={(on) =>
              onChange(on ? [...value, word] : value.filter((w) => w.toLowerCase() !== word.toLowerCase()))
            }
            className={CHIP}
          >
            {word}
          </Toggle>
        ))}
        {own.map((word) => (
          <Toggle
            key={word}
            variant="outline"
            size="sm"
            pressed
            aria-label={t("aboutYou.avoid.remove", { word })}
            onPressedChange={() => onChange(value.filter((w) => w !== word))}
            className={CHIP}
          >
            {word}
            <IconX className="size-3.5" aria-hidden />
          </Toggle>
        ))}
      </div>
      <div className="flex max-w-sm items-center gap-2">
        <Input
          id={inputId}
          aria-label={t("aboutYou.avoid.add")}
          placeholder={t("aboutYou.avoid.add")}
          maxLength={COVER_LETTER_LIMITS.avoidWord}
          disabled={full}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              add()
            }
          }}
        />
        <Button type="button" variant="outline" size="sm" disabled={!draft.trim() || full} onClick={add}>
          {t("aboutYou.avoid.addButton")}
        </Button>
      </div>
      {kept.map((word) => (
        <p key={word} className="text-xs text-muted-foreground">
          {t("aboutYou.avoid.closingKept", { word })}
        </p>
      ))}
    </Section>
  )
}

/** Whether there's nothing in About you yet. */
export function aboutIsEmpty(about: AboutYou): boolean {
  return (
    !about.writingSample &&
    about.whyNow.length === 0 &&
    !about.whyNowNote &&
    about.avoidWords.length === 0
  )
}

/** The answers in brief, for showing them without the form. */
export function AboutYouSummary({ about }: { about: AboutYou }) {
  const t = useT()
  const why = about.whyNow.map((r) => t(`aboutYou.reasons.${r}`))
  const lines = [
    { label: t("aboutYou.sample.title"), text: about.writingSample ?? t("aboutYou.summary.none") },
    {
      label: t("aboutYou.summary.whyNow"),
      text: [why.join(", "), about.whyNowNote].filter(Boolean).join(": ") || t("aboutYou.summary.none"),
    },
    {
      label: t("aboutYou.summary.avoid"),
      text: about.avoidWords.length ? about.avoidWords.join(", ") : t("aboutYou.summary.none"),
    },
  ]
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      {lines.map((line) => (
        <div key={line.label} className="contents">
          <dt className="text-muted-foreground">{line.label}</dt>
          <dd className="line-clamp-3 min-w-0 break-words">{line.text}</dd>
        </div>
      ))}
    </dl>
  )
}

type SaveResult = { intent: string; error: string | null }

/**
 * The About you questions with Save and Cancel. Posts intent "about-you" and the
 * answers as JSON ("aboutYou") to `action`, whose route saves them with saveAboutYou.
 */
export function AboutYouForm({
  initial,
  action,
  onDone,
}: {
  initial: AboutYou | null
  action: string
  onDone: () => void
}) {
  const t = useT()
  const [value, setValue] = useState<AboutYou>(initial ?? EMPTY_ABOUT_YOU)
  const fetcher = useFetcher<SaveResult>()
  const saving = fetcher.state !== "idle"
  const result = fetcher.data?.intent === "about-you" ? fetcher.data : undefined

  useEffect(() => {
    if (fetcher.state === "idle" && result && result.error === null) onDone()
  }, [fetcher.state, result, onDone])

  return (
    <fetcher.Form
      method="post"
      action={action}
      className="flex flex-col gap-6"
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone()
      }}
    >
      <input type="hidden" name="intent" value="about-you" />
      <input type="hidden" name="aboutYou" value={JSON.stringify(value)} />
      <AboutYouFields value={value} onChange={setValue} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? t("aboutYou.saving") : t("common.save")}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onDone}>
          {t("common.cancel")}
        </Button>
        {result?.error && (
          <p role="alert" className="text-sm text-destructive">
            {result.error}
          </p>
        )}
      </div>
    </fetcher.Form>
  )
}
