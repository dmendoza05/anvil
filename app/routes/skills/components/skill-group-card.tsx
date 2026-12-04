import { useEffect, useRef, useState } from "react"
import { useFetcher } from "react-router"
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronRight,
  IconDots,
  IconPencil,
  IconPlus,
  IconStar,
  IconStarFilled,
  IconTrash,
} from "@tabler/icons-react"
import { cn } from "cn"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "~/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { Input } from "~/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Textarea } from "~/components/ui/textarea"
import type { RatedSkillGroup, SkillKind } from "~/lib/db/skills.server"
import { MAX_SKILL_EXPLANATION, SKILL_RATING_LABELS, SKILL_RATINGS, type SkillRating } from "~/lib/skill-ratings"
import type { SkillsAction } from "../route"

type Target = { kind: SkillKind; name: string }
type Skill = RatedSkillGroup["items"][number]

/**
 * One skill group: its label with its explanation under it, its own rating and
 * a menu to rename, move or remove it; then a table of its skills (name,
 * context, confidence).
 */
export function SkillGroupCard({ group, first, last }: { group: RatedSkillGroup; first: boolean; last: boolean }) {
  const rated = group.items.filter((s) => s.rating !== null).length
  const [renaming, setRenaming] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const fetcher = useFetcher<SkillsAction>()
  const submit = (fields: Record<string, string>) => fetcher.submit({ group: group.label, ...fields }, { method: "post" })

  return (
    <Collapsible className="rounded-xl border">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {renaming ? (
            <RenameForm
              intent="rename-group"
              fields={{ group: group.label }}
              field="label"
              initial={group.label}
              label={`New name for ${group.label}`}
              onDone={() => setRenaming(false)}
            />
          ) : (
            <CollapsibleTrigger className="group/trigger flex min-w-0 items-center gap-2 self-start rounded-md px-1 py-1 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <IconChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]/trigger:rotate-90" />
              <span className="truncate font-medium">{group.label}</span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                {group.items.length} {group.items.length === 1 ? "skill" : "skills"} · {rated} rated
              </span>
            </CollapsibleTrigger>
          )}
          {/* Lined up with the label, past the chevron. */}
          <div className="ps-6">
            <EditableExplanation
              kind="group"
              name={group.label}
              explanation={group.explanation}
              emptyText="Describe this group"
              placeholder={`What you've done with ${group.label} overall: the kind of work, for how long, at what scale.`}
            />
          </div>
          {fetcher.data?.ok === false && (
            <p role="alert" className="ps-6 text-sm text-destructive">
              {fetcher.data.error}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <RatingInput kind="group" name={group.label} rating={group.rating} />
          <ItemMenu
            label={`Actions for ${group.label}`}
            first={first}
            last={last}
            removeText="Delete group"
            onRename={() => setRenaming(true)}
            onMove={(direction) => submit({ intent: "move-group", direction })}
            onRemove={() => (group.items.length > 0 || group.rating || group.explanation ? setConfirmRemove(true) : submit({ intent: "remove-group" }))}
          />
        </div>
      </div>

      <ConfirmRemove
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Delete ${group.label}?`}
        description={`This removes the group and its ${group.items.length} ${group.items.length === 1 ? "skill" : "skills"} from your skill list, with their ratings and context. Resumes you already tailored keep their own copy.`}
        confirmText="Delete group"
        onConfirm={() => submit({ intent: "remove-group" })}
      />

      <CollapsibleContent className="border-t">
        {group.items.length > 0 && (
          <Table className="table-fixed">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-1/4 ps-4">Name</TableHead>
                <TableHead>Context</TableHead>
                <TableHead className="w-56 pe-4">Confidence</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.items.map((skill, i) => (
                <SkillRow
                  key={skill.name}
                  group={group.label}
                  skill={skill}
                  first={i === 0}
                  last={i === group.items.length - 1}
                />
              ))}
            </TableBody>
          </Table>
        )}
        <div className={cn("p-4", group.items.length > 0 && "border-t")}>
          <AddSkillForm group={group.label} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function SkillRow({ group, skill, first, last }: { group: string; skill: Skill; first: boolean; last: boolean }) {
  const [renaming, setRenaming] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const fetcher = useFetcher<SkillsAction>()
  const submit = (fields: Record<string, string>) =>
    fetcher.submit({ group, skill: skill.name, ...fields }, { method: "post" })

  return (
    <TableRow className="hover:bg-transparent">
      <TableCell className="ps-4 align-top whitespace-normal">
        {renaming ? (
          <RenameForm
            intent="rename-skill"
            fields={{ group, skill: skill.name }}
            field="name"
            initial={skill.name}
            label={`New name for ${skill.name}`}
            onDone={() => setRenaming(false)}
          />
        ) : (
          <div className="flex items-start gap-1">
            <span className="min-w-0 flex-1 py-1 font-medium break-words">{skill.name}</span>
            <ItemMenu
              label={`Actions for ${skill.name}`}
              first={first}
              last={last}
              removeText="Remove skill"
              onRename={() => setRenaming(true)}
              onMove={(direction) => submit({ intent: "move-skill", direction })}
              onRemove={() => (skill.rating || skill.explanation ? setConfirmRemove(true) : submit({ intent: "remove-skill" }))}
            />
          </div>
        )}
        {fetcher.data?.ok === false && (
          <p role="alert" className="text-sm text-destructive">
            {fetcher.data.error}
          </p>
        )}
        <ConfirmRemove
          open={confirmRemove}
          onOpenChange={setConfirmRemove}
          title={`Remove ${skill.name}?`}
          description="This removes it from your skill list, with its rating and context. Resumes you already tailored keep their own copy."
          confirmText="Remove skill"
          onConfirm={() => submit({ intent: "remove-skill" })}
        />
      </TableCell>
      <TableCell className="align-top whitespace-normal">
        <EditableExplanation
          kind="skill"
          name={skill.name}
          explanation={skill.explanation}
          emptyText="Add context"
          placeholder={`Where you used ${skill.name}, for how long, and what you built with it.`}
        />
      </TableCell>
      <TableCell className="pe-4 align-top">
        <RatingInput kind="skill" name={skill.name} rating={skill.rating} />
      </TableCell>
    </TableRow>
  )
}

/** The "…" menu on a group or a skill: rename, move up or down, remove. */
function ItemMenu({
  label,
  first,
  last,
  removeText,
  onRename,
  onMove,
  onRemove,
}: {
  label: string
  first: boolean
  last: boolean
  removeText: string
  onRename: () => void
  onMove: (direction: "up" | "down") => void
  onRemove: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={label} className="shrink-0 text-muted-foreground" />}
      >
        <IconDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={onRename}>
          <IconPencil />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem disabled={first} onClick={() => onMove("up")}>
          <IconArrowUp />
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem disabled={last} onClick={() => onMove("down")}>
          <IconArrowDown />
          Move down
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onRemove}>
          <IconTrash />
          {removeText}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ConfirmRemove({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmText: string
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmText}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** A name, edited in place. Enter saves, Escape cancels; closes once saved. */
function RenameForm({
  intent,
  fields,
  field,
  initial,
  label,
  onDone,
}: {
  intent: string
  fields: Record<string, string>
  field: string
  initial: string
  label: string
  onDone: () => void
}) {
  const fetcher = useFetcher<SkillsAction>()
  const saving = fetcher.state !== "idle"

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onDone()
  }, [fetcher.state, fetcher.data, onDone])

  return (
    <fetcher.Form method="post" className="flex flex-col gap-1">
      <input type="hidden" name="intent" value={intent} />
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="flex items-center gap-1">
        <Input
          name={field}
          defaultValue={initial}
          required
          maxLength={200}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => e.key === "Escape" && onDone()}
          aria-label={label}
          className="h-8 min-w-0"
        />
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onDone}>
          Cancel
        </Button>
      </div>
      {fetcher.data?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {fetcher.data.error}
        </p>
      )}
    </fetcher.Form>
  )
}

/** An explanation as text; clicking it opens an editor in its place. */
function EditableExplanation({
  kind,
  name,
  explanation,
  emptyText,
  placeholder,
}: Target & { explanation: string | null; emptyText: string; placeholder: string }) {
  const [editing, setEditing] = useState(false)

  if (editing) {
    return (
      <ExplanationEditor
        kind={kind}
        name={name}
        explanation={explanation}
        placeholder={placeholder}
        onDone={() => setEditing(false)}
      />
    )
  }
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      aria-label={`${explanation ? "Edit" : "Add"} ${kind === "group" ? "description" : "context"} for ${name}`}
      className="group/edit -mx-1 flex max-w-full items-start gap-1.5 rounded-md px-1 py-1 text-start text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {explanation ? (
        <span className="whitespace-pre-line break-words">{explanation}</span>
      ) : (
        <span className="italic">{emptyText}</span>
      )}
      <IconPencil className="mt-0.5 size-3.5 shrink-0 opacity-0 group-hover/edit:opacity-100 group-focus-visible/edit:opacity-100" />
    </button>
  )
}

/** Five stars, saved on click. Clicking the current rating clears it. */
function RatingInput({ kind, name, rating }: Target & { rating: SkillRating | null }) {
  const fetcher = useFetcher<SkillsAction>()
  const [hovered, setHovered] = useState<SkillRating | null>(null)
  // Show the new rating while it saves.
  const pending = fetcher.formData?.get("rating")
  const current = pending === undefined || pending === null ? rating : pending === "" ? null : (Number(pending) as SkillRating)
  const shown = hovered ?? current

  function rate(value: SkillRating) {
    fetcher.submit({ intent: "rate", kind, name, rating: value === current ? "" : String(value) }, { method: "post" })
  }

  return (
    <div className="flex items-center gap-2">
      <div role="group" aria-label={`Rate ${name}`} className="flex" onMouseLeave={() => setHovered(null)}>
        {SKILL_RATINGS.map((value) => {
          const filled = shown !== null && value <= shown
          const Star = filled ? IconStarFilled : IconStar
          return (
            <button
              key={value}
              type="button"
              aria-pressed={current === value}
              aria-label={`${value} of 5, ${SKILL_RATING_LABELS[value]}${current === value ? " (click again to clear)" : ""}`}
              title={SKILL_RATING_LABELS[value]}
              onClick={() => rate(value)}
              onMouseEnter={() => setHovered(value)}
              className="rounded-sm p-0.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Star className={cn("size-4", filled ? "text-primary" : "text-muted-foreground/50")} />
            </button>
          )
        })}
      </div>
      <span className="w-20 text-xs text-muted-foreground">
        {fetcher.data?.ok === false ? (
          <span role="alert" className="text-destructive">
            Not saved
          </span>
        ) : shown !== null ? (
          SKILL_RATING_LABELS[shown]
        ) : (
          "Not rated"
        )}
      </span>
    </div>
  )
}

/** Edits an explanation. Closes once it's saved, or on Cancel / Escape. */
function ExplanationEditor({
  kind,
  name,
  explanation,
  placeholder,
  onDone,
}: Target & { explanation: string | null; placeholder: string; onDone: () => void }) {
  const fetcher = useFetcher<SkillsAction>()
  const [text, setText] = useState(explanation ?? "")
  const saving = fetcher.state !== "idle"
  const dirty = text.trim() !== (explanation ?? "")

  // Close when the save goes through (the loader has the new text by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onDone()
  }, [fetcher.state, fetcher.data, onDone])

  return (
    <fetcher.Form method="post" className="flex flex-col gap-2 py-1">
      <input type="hidden" name="intent" value="explain" />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="name" value={name} />
      <Textarea
        name="explanation"
        rows={3}
        autoFocus
        maxLength={MAX_SKILL_EXPLANATION}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone()
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit()
        }}
        placeholder={placeholder}
        aria-label={`${kind === "group" ? "Description" : "Context"} for ${name}`}
        className="text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={!dirty || saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onDone}>
          Cancel
        </Button>
        {fetcher.data?.ok === false && (
          <p role="alert" className="text-sm text-destructive">
            {fetcher.data.error}
          </p>
        )}
      </div>
    </fetcher.Form>
  )
}

/** Adds a skill to the end of the group. */
function AddSkillForm({ group }: { group: string }) {
  const fetcher = useFetcher<SkillsAction>()
  const form = useRef<HTMLFormElement>(null)
  const saving = fetcher.state !== "idle"

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) form.current?.reset()
  }, [fetcher.state, fetcher.data])

  return (
    <fetcher.Form ref={form} method="post" className="flex flex-col gap-1">
      <input type="hidden" name="intent" value="add-skill" />
      <input type="hidden" name="group" value={group} />
      <div className="flex gap-2">
        <Input
          name="skill"
          required
          maxLength={200}
          placeholder={`Add a skill to ${group}`}
          aria-label={`New skill for ${group}`}
          className="max-w-xs"
        />
        <Button type="submit" variant="outline" disabled={saving}>
          <IconPlus />
          Add
        </Button>
      </div>
      {fetcher.data?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {fetcher.data.error}
        </p>
      )}
    </fetcher.Form>
  )
}

/** Adds a new, empty skill group at the end of the list. */
export function AddGroupForm() {
  const fetcher = useFetcher<SkillsAction>()
  const form = useRef<HTMLFormElement>(null)
  const saving = fetcher.state !== "idle"

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) form.current?.reset()
  }, [fetcher.state, fetcher.data])

  return (
    <fetcher.Form ref={form} method="post" className="flex flex-col gap-1 rounded-xl border border-dashed p-3">
      <input type="hidden" name="intent" value="add-group" />
      <div className="flex gap-2">
        <Input name="label" required maxLength={200} placeholder="New group, e.g. Cloud" aria-label="New skill group" className="max-w-xs" />
        <Button type="submit" variant="outline" disabled={saving}>
          <IconPlus />
          Add group
        </Button>
      </div>
      {fetcher.data?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {fetcher.data.error}
        </p>
      )}
    </fetcher.Form>
  )
}
