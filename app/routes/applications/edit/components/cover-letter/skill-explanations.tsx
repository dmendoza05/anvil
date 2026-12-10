import { useEffect, useState } from "react"
import { useFetcher } from "react-router"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import type { SkillNoteForLetter } from "~/lib/cover-letter-draw-on"
import { useT } from "~/lib/i18n"
import { MAX_SKILL_EXPLANATION } from "~/lib/skill-ratings"

/**
 * Under the skills picked for the letter: how the user has used each, from the Skills page, so
 * the letter can say it in their words, editable here. A skill with no explanation asks for one.
 * Both save to the Skills page.
 */
export function SkillExplanations({
  skills,
  notes,
}: {
  skills: string[]
  /** By lowercase skill name. */
  notes: Record<string, SkillNoteForLetter>
}) {
  const t = useT()
  if (skills.length === 0) return null
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-sm font-medium">{t("coverLetter.drawOn.howUsed")}</p>
      <ul className="flex flex-col gap-2">
        {skills.map((skill) => (
          <li key={skill} className="text-sm">
            <SkillExplanation skill={skill} saved={notes[skill.toLowerCase()]?.explanation ?? null} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * One picked skill: its explanation with Edit, or, with none yet (or while editing), a field
 * asking how they've used it. Saved to the Skills page, the one copy.
 */
function SkillExplanation({ skill, saved }: { skill: string; saved: string | null }) {
  const t = useT()
  const fetcher = useFetcher<{ error: string | null }>()
  const [text, setText] = useState<string | null>(null)
  const error = fetcher.data?.error ?? null
  const id = `skill-note-${skill.replace(/\W+/g, "-")}`

  // Saved: back to showing it.
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data && !fetcher.data.error) setText(null)
  }, [fetcher.state, fetcher.data])

  if (saved && text === null)
    return (
      <p>
        <span className="font-medium">{skill}:</span> <span className="text-muted-foreground">{saved}</span>{" "}
        <Button
          variant="link"
          size="xs"
          className="h-auto p-0"
          aria-label={t("coverLetter.drawOn.editHowUsed", { skill })}
          onClick={() => setText(saved)}
        >
          {t("coverLetter.drawOn.edit")}
        </Button>
      </p>
    )

  const value = text ?? ""
  return (
    <fetcher.Form method="post" className="flex flex-col gap-1">
      <input type="hidden" name="intent" value="cover-letter-skill-note" />
      <input type="hidden" name="name" value={skill} />
      <label htmlFor={id} className="font-medium">
        {t("coverLetter.drawOn.howUsedSkill", { skill })}
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          name="explanation"
          value={value}
          autoFocus={saved !== null}
          maxLength={MAX_SKILL_EXPLANATION}
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-hint`}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" size="sm" variant="outline" disabled={!value.trim() || fetcher.state !== "idle"}>
          {t("common.save")}
        </Button>
        {saved && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setText(null)}>
            {t("common.cancel")}
          </Button>
        )}
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t("coverLetter.drawOn.howUsedHint")}
      </p>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </fetcher.Form>
  )
}
