import { useState } from "react"
import { IconX } from "@tabler/icons-react"

import { Field } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Textarea } from "~/components/ui/textarea"
import { COVER_LETTER_LIMITS, type LinePick } from "~/lib/cover-letter"
import { shortenDuty } from "~/lib/cover-letter-hints"
import { useT } from "~/lib/i18n"
import type { RankedBullet } from "~/lib/job-match"

/**
 * The experience for a body paragraph, with what happened: one resume line
 * (and other lines to use instead) or, where allowed, something not on the
 * resume. The box starts with the bullet's context from Work History, if it
 * has any; what's written here stays with the letter.
 */

/** Other lines offered. */
const OTHER_LINES = 5

/** What the picker shows: lines and their short labels, and each work-history line's context. */
export type LineSource = {
  /** Resume lines, best evidence first. */
  candidates: RankedBullet[]
  labels: Map<string, string>
  /** Work-history lines by text, with their context ("" for none). */
  notes: Record<string, string>
}

/** A line picked fresh: its box starts with the bullet's context. */
export function pickLine(bullet: string, notes: Record<string, string>): LinePick {
  return { bullet, happened: notes[bullet.trim()] || null }
}

export function LinePicker({
  value,
  onChange,
  source,
  exclude,
  empty,
  resultHint,
  allowOwn = false,
}: {
  value: LinePick | null
  onChange: (next: LinePick | null) => void
  source: LineSource
  /** The line the other body paragraph uses: not offered here. */
  exclude: string | null
  /** Shown while nothing is picked. */
  empty: string
  /** The box's placeholder: what this paragraph needs from what happened. */
  resultHint: string
  /** Offer "Something not on my resume": a box with no line behind it. */
  allowOwn?: boolean
}) {
  const t = useT()
  const [status, setStatus] = useState("")
  const titleOf = (bullet: string) => source.labels.get(bullet) ?? shortenDuty(bullet, 70)
  const others = source.candidates
    .filter((c) => c.text !== value?.bullet && c.text !== exclude)
    .slice(0, OTHER_LINES)
  const nameOf = (pick: LinePick) => (pick.bullet ? titleOf(pick.bullet) : t("coverLetter.line.own"))
  const use = (next: LinePick) => {
    setStatus(value ? t("coverLetter.line.replaced", { title: nameOf(value) }) : "")
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-4">
      {value ? (
        <div className="flex flex-col gap-3 rounded-xl border p-4">
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 text-sm font-medium" title={value.bullet ?? undefined}>
              {nameOf(value)}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("coverLetter.line.remove", { title: nameOf(value) })}
              onClick={() => {
                onChange(null)
                setStatus("")
              }}
            >
              <IconX />
            </Button>
          </div>
          <Field label={t("coverLetter.line.happened")}>
            {(id) => (
              <Textarea
                id={id}
                rows={3}
                maxLength={COVER_LETTER_LIMITS.happened}
                placeholder={resultHint}
                value={value.happened ?? ""}
                onChange={(e) => onChange({ ...value, happened: e.target.value || null })}
              />
            )}
          </Field>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{empty}</p>
      )}

      <p aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
        {status}
      </p>

      {others.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">
            {t(value ? "coverLetter.line.swap" : "coverLetter.line.pick")}
          </p>
          <ul className="flex flex-col gap-1">
            {others.map((c) => {
              const title = titleOf(c.text)
              return (
                <li
                  key={c.text}
                  className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 hover:bg-muted/60"
                >
                  <span className="min-w-0 text-sm" title={c.text}>
                    {title}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={t("coverLetter.line.useLabel", { title })}
                    onClick={() => use(pickLine(c.text, source.notes))}
                  >
                    {t("coverLetter.line.use")}
                  </Button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {allowOwn && (!value || value.bullet) && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => use({ bullet: null, happened: null })}
        >
          {t("coverLetter.line.useOwn")}
        </Button>
      )}
    </div>
  )
}
