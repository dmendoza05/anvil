import { useEffect, useId, useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck, IconPlus, IconSparkles, IconX } from "@tabler/icons-react"

import { agentName, useAgentChoice, useCanRunAgent } from "~/components/claude-run"

import { Field } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import { Toggle } from "~/components/ui/toggle"
import { COVER_LETTER_LIMITS, POLISH, type AboutYou, type Polish } from "~/lib/cover-letter"
import type { DescribeVoiceResult } from "~/routes/api/describe-voice/route"
import { sentences } from "~/lib/cover-letter-template-check"
import { useT } from "~/lib/i18n"

/**
 * About you: what the cover-letter questionnaire asks once and reuses in every
 * letter: a writing sample (the letter copies its style), their voice (how
 * polished letters sound, and traits of their style) and words they'd never
 * use. What happened behind a resume line is that line's note, not part of About
 * you. Used by the questionnaire's first screen and the About you section of the
 * Cover letter page.
 */

export const EMPTY_ABOUT_YOU: AboutYou = {
  writingSample: null,
  polish: "polished",
  voice: [],
  avoidWords: [],
  story: null,
}

/** Enough of a sample for the letter to copy its style. */
const ENOUGH_SENTENCES = 3

/** Shared by the sections: a heading, a hint, and what's inside. */
function Section({
  title,
  hint,
  hideTitle = false,
  children,
}: {
  title: string
  hint?: string
  /** When the title is already shown next to it (the Cover letter page's About you card). */
  hideTitle?: boolean
  children: React.ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 id={id} className={hideTitle ? "sr-only" : "font-medium"}>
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

      <VoiceFields value={value} onChange={set} />

      <AvoidWords value={value.avoidWords} onChange={(avoidWords) => set({ avoidWords })} />
    </div>
  )
}

/** A few sentences the user wrote: pasted, or written now from a prompt. */
export function WritingSample({
  value,
  onChange,
  hideTitle,
}: {
  value: string | null
  onChange: (value: string | null) => void
  hideTitle?: boolean
}) {
  const t = useT()
  const [mode, setMode] = useState<"paste" | "prompt" | "intro">("paste")
  const count = value ? sentences(value).length : 0

  return (
    <Section title={t("aboutYou.sample.title")} hint={t("aboutYou.sample.hint")} hideTitle={hideTitle}>
      <div role="group" aria-label={t("aboutYou.sample.title")} className="flex flex-wrap gap-2">
        {(["paste", "prompt", "intro"] as const).map((m) => (
          <Toggle
            key={m}
            variant="outline"
            size="sm"
            pressed={mode === m}
            onPressedChange={(on) => on && setMode(m)}
            className={CHIP}
          >
            {t(`aboutYou.sample.${m}`)}
          </Toggle>
        ))}
      </div>
      <Field label={t(`aboutYou.sample.${mode}Label`)}>
        {(id) => (
          <>
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
              {t(`aboutYou.sample.${mode}Hint`)}
            </p>
            <Textarea
              id={id}
              aria-describedby={`${id}-hint`}
              rows={4}
              maxLength={COVER_LETTER_LIMITS.writingSample}
              placeholder={mode === "paste" ? t("aboutYou.sample.pastePlaceholder") : undefined}
              value={value ?? ""}
              onChange={(e) => onChange(e.target.value || null)}
            />
          </>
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

/**
 * How letters should sound: how polished next to the sample, and traits of the
 * user's style. An AI agent describes the traits from the writing sample (the
 * one in `value`), and the user edits them; nothing is kept until the form saves.
 */
export function VoiceFields({
  value,
  onChange,
  hideTitle,
}: {
  value: AboutYou
  onChange: (patch: Partial<AboutYou>) => void
  hideTitle?: boolean
}) {
  const t = useT()
  const id = useId()
  const canRun = useCanRunAgent()
  const choice = useAgentChoice()
  const agent = choice.agent ?? "claude"
  const who = agent === "claude" ? "Claude" : choice.model || agentName(agent)
  const describe = useFetcher<DescribeVoiceResult>()
  const describing = describe.state !== "idle"
  const sample = value.writingSample?.trim() ?? ""
  const traits = value.voice
  const full = traits.length >= COVER_LETTER_LIMITS.maxVoiceTraits

  // The agent's traits replace the list, once per answer.
  const [used, setUsed] = useState<DescribeVoiceResult | undefined>(undefined)
  useEffect(() => {
    if (describe.state === "idle" && describe.data?.ok && describe.data !== used) {
      setUsed(describe.data)
      onChange({ voice: describe.data.traits })
    }
  }, [describe.state, describe.data, used, onChange])
  const error = describe.state === "idle" && describe.data && !describe.data.ok ? describe.data.error : null

  const setTrait = (i: number, text: string) => onChange({ voice: traits.map((x, j) => (j === i ? text : x)) })
  const removeTrait = (i: number) => onChange({ voice: traits.filter((_, j) => j !== i) })
  const why = !sample ? t("aboutYou.voice.needSample") : !canRun ? t("aboutYou.voice.noAgent") : null

  return (
    <Section title={t("aboutYou.voice.title")} hint={t("aboutYou.voice.hint")} hideTitle={hideTitle}>
      <div className="flex flex-col gap-2">
        <p id={`${id}-polish`} className="text-sm font-medium">
          {t("aboutYou.voice.polishLabel")}
        </p>
        <div role="radiogroup" aria-labelledby={`${id}-polish`} className="flex flex-wrap gap-2">
          {(Object.keys(POLISH) as Polish[]).map((key) => (
            <Toggle
              key={key}
              role="radio"
              aria-checked={value.polish === key}
              variant="outline"
              size="sm"
              pressed={value.polish === key}
              onPressedChange={(on) => on && onChange({ polish: key })}
              className={CHIP}
            >
              {t(`aboutYou.voice.polish.${key}`)}
            </Toggle>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t(`aboutYou.voice.polishHint.${value.polish}`)}</p>
      </div>

      <div className="flex flex-col gap-2">
        <p id={`${id}-traits`} className="text-sm font-medium">
          {t("aboutYou.voice.traitsLabel")}
        </p>
        {traits.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("aboutYou.voice.empty")}</p>
        ) : (
          <ul aria-labelledby={`${id}-traits`} className="flex flex-col gap-2">
            {traits.map((trait, i) => (
              <li key={i} className="flex items-center gap-2">
                <Input
                  aria-label={t("aboutYou.voice.trait", { n: i + 1 })}
                  maxLength={COVER_LETTER_LIMITS.voiceTrait}
                  placeholder={t("aboutYou.voice.traitPlaceholder")}
                  value={trait}
                  disabled={describing}
                  onChange={(e) => setTrait(i, e.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("aboutYou.voice.removeTrait", { n: i + 1 })}
                  disabled={describing}
                  onClick={() => removeTrait(i)}
                >
                  <IconX />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={describing || why !== null}
            aria-describedby={why ? `${id}-why` : undefined}
            onClick={() =>
              describe.submit(
                { sample, agent, ...(agent !== "claude" && { model: choice.model }) },
                { method: "post", action: "/api/describe-voice" },
              )
            }
          >
            <IconSparkles />
            {describing
              ? t("aboutYou.voice.describing", { who })
              : t(traits.length > 0 ? "aboutYou.voice.describeAgain" : "aboutYou.voice.describe")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={describing || full}
            onClick={() => onChange({ voice: [...traits, ""] })}
          >
            <IconPlus />
            {t("aboutYou.voice.addTrait")}
          </Button>
        </div>
        {why && (
          <p id={`${id}-why`} className="text-xs text-muted-foreground">
            {why}
          </p>
        )}
        {!why && traits.length > 0 && !describing && (
          <p className="text-xs text-muted-foreground">{t("aboutYou.voice.againHint")}</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Section>
  )
}

/** Words the letter leaves out: the user types them, and each shows as a chip that removes it. */
export function AvoidWords({
  value,
  onChange,
  hideTitle,
}: {
  value: string[]
  onChange: (value: string[]) => void
  hideTitle?: boolean
}) {
  const t = useT()
  const inputId = useId()
  const [draft, setDraft] = useState("")
  const has = (word: string) => value.some((w) => w.toLowerCase() === word.toLowerCase())
  const full = value.length >= COVER_LETTER_LIMITS.maxAvoidWords

  const add = () => {
    const word = draft.trim().slice(0, COVER_LETTER_LIMITS.avoidWord)
    if (word && !has(word) && !full) onChange([...value, word])
    setDraft("")
  }

  return (
    <Section title={t("aboutYou.avoid.title")} hint={t("aboutYou.avoid.hint")} hideTitle={hideTitle}>
      {value.length > 0 && (
        <div role="group" aria-label={t("aboutYou.avoid.title")} className="flex flex-wrap gap-2">
          {value.map((word) => (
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
      )}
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
    </Section>
  )
}

/** Whether there's nothing in About you yet. */
export function aboutIsEmpty(about: AboutYou): boolean {
  return !about.writingSample && about.voice.length === 0 && about.avoidWords.length === 0
}

/** The parts of About you, each edited on its own on the Cover letter page. */
export type AboutYouPart = "sample" | "voice" | "avoid"
export const ABOUT_YOU_PARTS: AboutYouPart[] = ["sample", "voice", "avoid"]

/** Whether a part has an answer. */
export function partAnswered(about: AboutYou | null, part: AboutYouPart): boolean {
  if (!about) return false
  if (part === "sample") return Boolean(about.writingSample)
  if (part === "voice") return about.voice.length > 0 || about.polish !== EMPTY_ABOUT_YOU.polish
  return about.avoidWords.length > 0
}

/** One part's answer in brief, for showing it without the form. */
export function AboutYouPartSummary({ about, part }: { about: AboutYou; part: AboutYouPart }) {
  const t = useT()
  if (part === "sample") return <p className="line-clamp-4 text-sm break-words">{about.writingSample}</p>
  if (part === "voice")
    return (
      <div className="flex flex-col gap-1 text-sm break-words">
        <p>{t(`aboutYou.voice.polish.${about.polish}`)}</p>
        {about.voice.length > 0 && (
          <ul className="ms-4 list-disc text-muted-foreground">
            {about.voice.map((trait, i) => (
              <li key={i}>{trait}</li>
            ))}
          </ul>
        )}
      </div>
    )
  return <p className="text-sm break-words">{about.avoidWords.join(", ")}</p>
}

/** One part's questions, controlled. */
function PartFields({
  part,
  value,
  onChange,
}: {
  part: AboutYouPart
  value: AboutYou
  onChange: (patch: Partial<AboutYou>) => void
}) {
  if (part === "sample")
    return <WritingSample hideTitle value={value.writingSample} onChange={(writingSample) => onChange({ writingSample })} />
  if (part === "voice") return <VoiceFields hideTitle value={value} onChange={onChange} />
  return <AvoidWords hideTitle value={value.avoidWords} onChange={(avoidWords) => onChange({ avoidWords })} />
}

type SaveResult = { intent: string; error: string | null }

/**
 * The About you questions with Save and Cancel. Posts intent "about-you" and the
 * answers as JSON ("aboutYou") to `action`, whose route saves them with saveAboutYou.
 */
export function AboutYouForm({
  initial,
  action,
  part,
  onDone,
}: {
  initial: AboutYou | null
  action: string
  /** Only this part's questions; the rest of the answers are saved as they were. */
  part?: AboutYouPart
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
      {part ? (
        <PartFields part={part} value={value} onChange={(patch) => setValue((v) => ({ ...v, ...patch }))} />
      ) : (
        <AboutYouFields value={value} onChange={setValue} />
      )}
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
