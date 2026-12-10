import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useFetcher } from "react-router"
import { cn } from "cn"
import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react"

import { CollapsibleSection } from "~/components/collapsible-section"
import { SectionFindings } from "~/components/section-findings"
import { Field } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import { Textarea } from "~/components/ui/textarea"
import type { BaseDraftView } from "~/lib/db/cover-letters.server"
import { DraftPiece } from "~/routes/cover-letter/components/draft-piece"
import { COVER_LETTER_LIMITS, storyLabel, storyText, type BaseLetter, type Place, type Story } from "~/lib/cover-letter"
import { checkStory } from "~/lib/cover-letter-story-checks"
import { useT } from "~/lib/i18n"
import type { Finding } from "~/lib/resume-check"
import { AchievementKinds } from "~/routes/cover-letter/components/achievement-kinds"
import type { StoryTarget } from "~/routes/cover-letter/components/base-letter-banner"
import { ResumeLinePicker, type ResumeLine } from "~/routes/cover-letter/components/resume-line-picker"

/**
 * The base letter as cards, one per part, edited in place like the Resume
 * page's sections: Add or Edit, then Save or Cancel.
 */

type SaveResult = { intent: string; error: string | null }

/** Saves part of the base letter, and calls `done` once it's through. */
function useSavePart(done: () => void) {
  const fetcher = useFetcher<SaveResult>()
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.error === null) done()
  }, [fetcher.state, fetcher.data, done])
  return {
    saving: fetcher.state !== "idle",
    error: fetcher.data?.error ?? null,
    save: (patch: Partial<BaseLetter>) =>
      fetcher.submit({ intent: "base-letter", patch: JSON.stringify(patch) }, { method: "post", action: "/cover-letter" }),
  }
}

/** A card's form: its fields, then Save and Cancel. */
function PartForm({
  onSave,
  onCancel,
  saving,
  error,
  children,
}: {
  onSave: () => void
  onCancel: () => void
  saving: boolean
  error: string | null
  children: React.ReactNode
}) {
  const t = useT()
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSave()
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel()
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit()
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {t(saving ? "coverLetter.base.saving" : "coverLetter.base.save")}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onCancel}>
          {t("coverLetter.base.cancel")}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t("coverLetter.base.saveError", { error })}
          </p>
        )}
      </div>
    </form>
  )
}

function EditButton({ filled, label, onClick }: { filled: boolean; label: string; onClick: () => void }) {
  const t = useT()
  return (
    <Button variant="outline" size="sm" aria-label={label} onClick={onClick}>
      <IconPencil />
      {t(filled ? "coverLetter.base.edit" : "coverLetter.base.add")}
    </Button>
  )
}

function Empty() {
  const t = useT()
  return <p className="text-sm text-muted-foreground">{t("coverLetter.base.empty")}</p>
}

/** Name and contact details, from the resume. */
export function HeaderCard({ name, contact }: { name: string; contact: string[] }) {
  const t = useT()

  return (
    <CollapsibleSection
      id="letter-header"
      title={t("coverLetter.base.header")}
      actions={
        <Button variant="outline" size="sm" nativeButton={false} render={<Link to="/resume" />}>
          {t("coverLetter.base.editOnResume")}
        </Button>
      }
    >
      <p className="font-medium">{name}</p>
      <p className="text-sm break-words text-muted-foreground">{contact.join(" · ")}</p>
    </CollapsibleSection>
  )
}

const NEW_STORY: Story = { id: "", title: null, where: null, did: "", result: null }
const newId = () => crypto.randomUUID().slice(0, 8)

/** Select value for a place the user types: one not on the resume. */
const OTHER_PLACE = "__other__"

export function StoriesCard({
  stories,
  places,
  resumeLines,
  request,
  letterDraft,
}: {
  stories: Story[]
  places: Place[]
  resumeLines: ResumeLine[]
  /** A form the banner asked to open; each new `seq` is a new ask. */
  request: { target: StoryTarget; seq: number } | null
  /** The AI draft, for each achievement's letter paragraph. */
  letterDraft: BaseDraftView | null
}) {
  const t = useT()
  const lineTexts = resumeLines.map((line) => line.text)
  // In the Resume page's form: one alert at the top of the card, each finding naming its achievement.
  const findings: Finding[] = stories.flatMap((story) =>
    checkStory(story, lineTexts).map((check) => ({
      rule: check.key,
      severity: "suggestion" as const,
      where: `${t("coverLetter.base.stories")} · ${storyLabel(story)}`,
      message:
        check.key === "weak"
          ? t("coverLetter.base.storyCheck.weak", { phrase: check.phrase })
          : t(`coverLetter.base.storyCheck.${check.key}`),
    })),
  )
  /** The resume line a new achievement started from, shown for reference while writing it. */
  const [reference, setReference] = useState<ResumeLine | null>(null)
  /** Whether the place is typed in ("Somewhere else") rather than picked from the resume. */
  const [otherPlace, setOtherPlace] = useState(false)
  /** The story being edited: its place, or `stories.length` for a new one. */
  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState<Story>(NEW_STORY)
  const done = useCallback(() => setEditing(null), [])
  const { save, saving, error } = useSavePart(done)
  const edit = (i: number, from: ResumeLine | null = null) => {
    const story = from
      ? { ...NEW_STORY, id: newId(), where: from.place }
      : (stories[i] ?? { ...NEW_STORY, id: newId() })
    setDraft(story)
    setReference(from)
    setOtherPlace(Boolean(story.where && !places.some((p) => p.label === story.where?.label)))
    setEditing(i)
  }
  const change = (patch: Partial<Story>) => setDraft((s) => ({ ...s, ...patch }))
  const didRef = useRef<HTMLTextAreaElement>(null)

  // The banner's links: open the section and the form asked for. While another form is open, only
  // go to the card, so nothing half written is lost.
  useEffect(() => {
    if (!request) return
    if (editing === null) edit(request.target === "new" ? stories.length : request.target)
    requestAnimationFrame(() => document.getElementById("letter-stories")?.scrollIntoView({ behavior: "smooth", block: "start" }))
    // Only for a new ask, not when the stories or the form change.
  }, [request?.seq])
  // Listed by where they happened, in the order first added; no place comes last.
  const groups: [string | null, { story: Story; i: number }[]][] = []
  stories.forEach((story, i) => {
    const place = story.where?.label ?? null
    const group = groups.find(([p]) => p === place)
    if (group) group[1].push({ story, i })
    else groups.push([place, [{ story, i }]])
  })
  groups.sort(([a], [b]) => Number(a === null) - Number(b === null))

  const form = (
    <PartForm
      onSave={() => save({ stories: Object.assign([...stories], { [editing ?? 0]: draft }) })}
      onCancel={done}
      saving={saving}
      error={error}
    >
      <Field label={t("coverLetter.base.where")} hint={t("coverLetter.base.whereHint")}>
        {(id) => (
          <Select
            value={otherPlace ? OTHER_PLACE : (draft.where?.label ?? "")}
            onValueChange={(label) => {
              setOtherPlace(label === OTHER_PLACE)
              change({ where: places.find((p) => p.label === label) ?? null })
            }}
          >
            <SelectTrigger id={id} className="w-full">
              <SelectValue>
                {otherPlace ? t("coverLetter.base.otherPlace") : (draft.where?.label ?? t("coverLetter.base.noPlace"))}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">{t("coverLetter.base.noPlace")}</SelectItem>
              {places.map((p) => (
                <SelectItem key={p.label} value={p.label}>
                  {p.label}
                </SelectItem>
              ))}
              <SelectItem value={OTHER_PLACE}>{t("coverLetter.base.otherPlace")}</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Field>
      {otherPlace && (
        <Field label={t("coverLetter.base.otherPlaceLabel")} hint={t("coverLetter.base.otherPlaceHint")}>
          {(id) => (
            <Input
              id={id}
              maxLength={COVER_LETTER_LIMITS.shortAnswer}
              value={draft.where?.label ?? ""}
              onChange={(e) => {
                const label = e.target.value
                change({ where: label.trim() ? { label, lead: label } : null })
              }}
            />
          )}
        </Field>
      )}
      {reference && (
        <div className="flex flex-col gap-1 rounded-md bg-muted px-3 py-2 text-sm">
          <p>
            <span className="font-medium">{t("coverLetter.base.reference")}</span> {reference.text}
          </p>
          {reference.note && (
            <p className="text-muted-foreground">
              <span className="font-medium">{t("coverLetter.base.referenceNote")}</span> {reference.note}
            </p>
          )}
        </div>
      )}
      <AchievementKinds
        did={draft.did}
        onStart={(text) => {
          change({ did: text })
          // Into the field, after the opener, to go on writing.
          requestAnimationFrame(() => {
            const field = didRef.current
            field?.focus()
            field?.setSelectionRange(text.length, text.length)
          })
        }}
      />
      {(["did", "result"] as const).map((field) => (
        <Field key={field} label={t(`coverLetter.base.${field}`)} hint={t(`coverLetter.base.${field}Hint`)}>
          {(id) => (
            <Textarea
              id={id}
              ref={field === "did" ? didRef : undefined}
              rows={2}
              required={field === "did"}
              autoFocus={field === "did"}
              maxLength={COVER_LETTER_LIMITS.story}
              value={draft[field] ?? ""}
              onChange={(e) => change({ [field]: e.target.value })}
            />
          )}
        </Field>
      ))}
      <Field label={t("coverLetter.base.storyTitle")} hint={t("coverLetter.base.storyTitleHint")}>
        {(id) => (
          <Input
            id={id}
            maxLength={COVER_LETTER_LIMITS.shortAnswer}
            value={draft.title ?? ""}
            onChange={(e) => change({ title: e.target.value.trim() ? e.target.value : null })}
          />
        )}
      </Field>
    </PartForm>
  )

  return (
    <CollapsibleSection
      id="letter-stories"
      title={t("coverLetter.base.stories")}
      meta={stories.length || undefined}
      openSignal={request?.seq}
    >
      {/* What the card is for, then its buttons and checks, so the buttons read in context. */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            <p>{t("coverLetter.base.storiesAbout")}</p>
            {/* Past the two a letter needs, a gentle nudge rather than a banner warning. */}
            {stories.length >= 2 && stories.length < COVER_LETTER_LIMITS.maxStories && (
              <p>{t("coverLetter.base.storiesMore")}</p>
            )}
          </div>
          {editing === null && stories.length < COVER_LETTER_LIMITS.maxStories && (
            <div className="flex flex-wrap gap-2">
              {resumeLines.length > 0 && (
                <ResumeLinePicker lines={resumeLines} onPick={(line) => edit(stories.length, line)} />
              )}
              <Button variant="outline" size="sm" onClick={() => edit(stories.length)}>
                <IconPlus />
                {t("coverLetter.base.addStory")}
              </Button>
            </div>
          )}
        </div>
        <SectionFindings findings={findings} grouped />
        {stories.length === 0 && editing === null && <Empty />}
        {groups.map(([place, items]) => (
          <section key={place ?? ""} aria-label={place ?? t("coverLetter.base.noPlace")} className="flex flex-col gap-3">
            <h3 className="text-xs font-medium text-muted-foreground">{place ?? t("coverLetter.base.noPlace")}</h3>
            {items.map(({ story, i }) => {
              const label = storyLabel(story)
              return editing === i ? (
                <div key={story.id}>{form}</div>
              ) : (
                <div key={story.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {story.title && <p className="font-medium break-words">{story.title}</p>}
                    <p className={cn("text-sm break-words", story.title && "text-muted-foreground")}>
                      {storyText(story)}
                    </p>
                    {letterDraft && (
                      <div className="mt-2 rounded-md border-s-2 ps-3 text-sm">
                        <p className="text-xs font-medium text-muted-foreground">
                          {t("coverLetter.base.draft.paragraphLabel")}
                        </p>
                        {letterDraft.paragraphs[story.id] ? (
                          <DraftPiece
                            piece={story.id}
                            view={letterDraft.paragraphs[story.id]}
                            name={t("coverLetter.base.draft.pieceParagraph", { title: label })}
                          />
                        ) : (
                          <p className="text-muted-foreground">{t("coverLetter.base.draft.noParagraph")}</p>
                        )}
                      </div>
                    )}
                  </div>
                  {editing === null && (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("coverLetter.base.editStory", { title: label })}
                        onClick={() => edit(i)}
                      >
                        <IconPencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("coverLetter.base.removeStory", { title: label })}
                        disabled={saving}
                        onClick={() => {
                          if (confirm(t("coverLetter.base.removeConfirm", { title: label })))
                            save({ stories: stories.filter((_, j) => j !== i) })
                        }}
                      >
                        <IconTrash />
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        ))}
        {editing === stories.length && form}
      </div>
    </CollapsibleSection>
  )
}

