import { useEffect, useState } from "react"
import { useFetcher } from "react-router"

import { Field } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import { Textarea } from "~/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import {
  COVER_LETTER_LIMITS,
  WHY_NOW_REASONS,
  type AboutYou,
  type Voice,
  type WhyNowReason,
} from "~/lib/cover-letter"

/**
 * About you: what the cover-letter wizard asks once and reuses in every letter
 * (your voice, why you're looking now, a story). Used by the wizard's first
 * screen and by the About you section on the Master Resume page.
 */

export const EMPTY_ABOUT_YOU: AboutYou = {
  voice: { formality: null, energy: null, style: null },
  whyNow: [],
  whyNowNote: null,
  story: null,
}

/** Two sentences per voice axis: the user picks the one that sounds like them. */
const VOICE_ROUNDS: {
  axis: keyof Voice
  question: string
  options: { value: string; label: string; sample: string }[]
}[] = [
  {
    axis: "formality",
    question: "Which sounds more like you?",
    options: [
      {
        value: "formal",
        label: "Formal",
        sample: "I would welcome the opportunity to discuss how my experience could support your team.",
      },
      { value: "conversational", label: "Conversational", sample: "I'd love to talk about what I could help your team build." },
    ],
  },
  {
    axis: "energy",
    question: "And which of these?",
    options: [
      {
        value: "reserved",
        label: "Reserved",
        sample: "The redesign reduced page load times by 40%, which improved retention.",
      },
      {
        value: "enthusiastic",
        label: "Enthusiastic",
        sample: "Watching page load times drop 40%, and retention climb with them, was a highlight of my year.",
      },
    ],
  },
  {
    axis: "style",
    question: "Last one:",
    options: [
      { value: "concise", label: "Concise", sample: "I rebuilt the checkout flow and cut drop-off by 18%." },
      {
        value: "storytelling",
        label: "Storytelling",
        sample:
          "When customers kept abandoning checkout, I listened in on support calls, found the confusing step and rebuilt the flow. Drop-off fell 18%.",
      },
    ],
  },
]

const VOICE_LABELS: Record<string, string> = Object.fromEntries(
  VOICE_ROUNDS.flatMap((r) => r.options.map((o) => [o.value, o.label])),
)

/** The About you questions, controlled: the parent keeps the value and saves it. */
export function AboutYouFields({ value, onChange }: { value: AboutYou; onChange: (next: AboutYou) => void }) {
  const set = (patch: Partial<AboutYou>) => onChange({ ...value, ...patch })
  const full = value.whyNow.length >= 3

  return (
    <div className="flex flex-col gap-8">
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 font-medium">Your voice</legend>
        <p className="-mt-2 text-sm text-muted-foreground">
          Pick the sentence that sounds more like you. The letter is written in your voice, so it doesn't read like
          everyone else's.
        </p>
        {VOICE_ROUNDS.map((round) => (
          <div key={round.axis} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <p id={`voice-${round.axis}`} className="text-sm">
                {round.question}
              </p>
              {value.voice[round.axis] && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                  onClick={() => set({ voice: { ...value.voice, [round.axis]: null } })}
                >
                  Either is fine
                </button>
              )}
            </div>
            <RadioGroup
              aria-labelledby={`voice-${round.axis}`}
              value={value.voice[round.axis] ?? ""}
              onValueChange={(v) => set({ voice: { ...value.voice, [round.axis]: v || null } })}
              className="grid gap-2 sm:grid-cols-2"
            >
              {round.options.map((option) => (
                <Label
                  key={option.value}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 font-normal leading-snug has-data-checked:border-primary has-data-checked:bg-primary/5"
                >
                  <RadioGroupItem value={option.value} className="mt-0.5" />
                  <span className="flex flex-col gap-1">
                    <span className="text-sm">“{option.sample}”</span>
                    <span className="text-xs text-muted-foreground">{option.label}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </div>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-medium">Why are you looking now?</legend>
        <p className="-mt-2 text-sm text-muted-foreground">
          Pick up to 3. Letters answer “why now”, and it's usually the same for every job.
        </p>
        <ToggleGroup
          multiple
          variant="outline"
          size="sm"
          aria-label="Why are you looking now?"
          value={value.whyNow}
          onValueChange={(next) => set({ whyNow: (next as WhyNowReason[]).slice(0, 3) })}
          className="flex w-full flex-wrap"
        >
          {(Object.entries(WHY_NOW_REASONS) as [WhyNowReason, string][]).map(([key, label]) => (
            <ToggleGroupItem
              key={key}
              value={key}
              disabled={full && !value.whyNow.includes(key)}
              className="data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Field label="Anything to add? (optional)" hint="One line, e.g. “I want to work closer to the people who use what I build.”">
          {(id) => (
            <Input
              id={id}
              maxLength={COVER_LETTER_LIMITS.shortAnswer}
              value={value.whyNowNote ?? ""}
              onChange={(e) => set({ whyNowNote: e.target.value || null })}
            />
          )}
        </Field>
      </fieldset>

      <Field
        label="A moment you're proud of that isn't on your resume (optional)"
        hint="1–2 sentences. It gives the letter something your resume can't. Leave out anything you wouldn't bring up in an interview, like health or family."
      >
        {(id) => (
          <Textarea
            id={id}
            rows={3}
            maxLength={COVER_LETTER_LIMITS.story}
            placeholder="The time I…"
            value={value.story ?? ""}
            onChange={(e) => set({ story: e.target.value || null })}
          />
        )}
      </Field>
    </div>
  )
}

/** One-line summaries of the answers, for showing them without the form. */
export function aboutYouLines(about: AboutYou): { label: string; text: string }[] {
  const voice = Object.values(about.voice)
    .filter((v): v is NonNullable<typeof v> => v !== null)
    .map((v) => VOICE_LABELS[v])
  const why = about.whyNow.map((r) => WHY_NOW_REASONS[r])
  return [
    { label: "Voice", text: voice.length ? voice.join(" · ") : "Not picked" },
    {
      label: "Looking for",
      text: [why.join(", "), about.whyNowNote].filter(Boolean).join(": ") || "Not answered",
    },
    { label: "Story", text: about.story ?? "None" },
  ]
}

export function AboutYouSummary({ about }: { about: AboutYou }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      {aboutYouLines(about).map((line) => (
        <div key={line.label} className="contents">
          <dt className="text-muted-foreground">{line.label}</dt>
          <dd className="min-w-0 break-words">{line.text}</dd>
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
  submitLabel = "Save",
}: {
  initial: AboutYou | null
  action: string
  onDone: () => void
  submitLabel?: string
}) {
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
          {saving ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onDone}>
          Cancel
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
