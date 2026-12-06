import { useEffect, useId, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconChevronRight, IconGripVertical, IconPencil, IconPlus, IconStar, IconStarFilled } from "@tabler/icons-react"
import { cn } from "cn"

import { ConfirmRemove, ItemMenu } from "~/components/item-menu"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Textarea } from "~/components/ui/textarea"
import type { RatedSkillGroup, SkillKind } from "~/lib/db/skills.server"
import { usePersistentOpen } from "~/lib/open-state"
import { MAX_SKILL_EXPLANATION, SKILL_RATING_LABELS, SKILL_RATINGS, type SkillRating } from "~/lib/skill-ratings"
import type { SkillsAction } from "../route"

type Target = { kind: SkillKind; name: string }
type Skill = RatedSkillGroup["items"][number]

/**
 * Every skill group in one table with four columns: a handle to drag the
 * group to another place, the group (its name and description), its own
 * rating, and a menu to rename, move or remove it. Each group is its
 * own body (see SkillGroupRows), so it drags as one piece with its skills.
 */
export function SkillGroupsTable({ groups }: { groups: RatedSkillGroup[] }) {
  const reorder = useFetcher<SkillsAction>()
  // While a drop saves, show the group where it was dropped.
  const shown = pendingOrder(groups, (g) => g.label, reorder.formData, "group")
  const drag = useDragReorder(shown.length, (from, to) =>
    reorder.submit({ intent: "move-group-to", group: shown[from].label, position: String(to) }, { method: "post" }),
  )

  return (
    <div className="flex flex-col gap-1">
      <div className="rounded-xl border">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 ps-2">
                <span className="sr-only">Reorder</span>
              </TableHead>
              <TableHead className="ps-1">Group</TableHead>
              <TableHead className="w-56">Confidence</TableHead>
              <TableHead className="w-12 pe-2">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          {shown.map((group, i) => (
            <SkillGroupRows key={group.label} group={group} index={i} count={shown.length} drag={drag} />
          ))}
        </Table>
      </div>
      {reorder.state === "idle" && reorder.data?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {reorder.data.error}
        </p>
      )}
    </div>
  )
}

/**
 * One skill group, as a body of the groups table. Its first row has its
 * label with its description under it, its own rating, and its menu; when
 * open, a second row holds a table of its skills (name, context, confidence).
 */
function SkillGroupRows({ group, index, count, drag }: { group: RatedSkillGroup; index: number; count: number; drag: DragReorder }) {
  const [renaming, setRenaming] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [open, setOpen] = usePersistentOpen(`skill-group:${group.label}`, false)
  const fetcher = useFetcher<SkillsAction>()
  const submit = (fields: Record<string, string>) => fetcher.submit({ group: group.label, ...fields }, { method: "post" })
  const skillsId = useId()

  const reorder = useFetcher<SkillsAction>()
  // While a drop saves, show the skill where it was dropped.
  const items = pendingOrder(group.items, (s) => s.name, reorder.formData, "skill")
  const skillDrag = useDragReorder(items.length, (from, to) =>
    reorder.submit({ intent: "move-skill-to", group: group.label, skill: items[from].name, position: String(to) }, { method: "post" }),
  )

  const row = "hover:bg-transparent has-aria-expanded:bg-transparent"
  return (
    <TableBody
      className={cn("border-b last:border-0", dragRowClass(drag, index))}
      {...dropTargetProps(GROUP_DRAG_TYPE, drag, index)}
    >
      <TableRow className={cn(row, open && "border-b-0")}>
        <TableCell rowSpan={open ? 2 : 1} className="ps-2 pe-0 align-top">
          <DragHandle type={GROUP_DRAG_TYPE} value={group.label} drag={drag} index={index} dragImage="tbody" />
        </TableCell>
        <TableCell className="ps-1 align-top whitespace-normal">
          {/* Name and description side by side; the description wraps under the name when there's no room. */}
          <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-0.5">
            {renaming ? (
              <div className="min-w-64 flex-1">
                <RenameForm
                  intent="rename-group"
                  fields={{ group: group.label }}
                  field="label"
                  initial={group.label}
                  label={`New name for ${group.label}`}
                  onDone={() => setRenaming(false)}
                />
              </div>
            ) : (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={open ? skillsId : undefined}
                onClick={() => setOpen(!open)}
                className="flex min-w-0 items-center gap-2 self-start rounded-md px-1 py-1 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <IconChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
                <span className="truncate font-medium">{group.label}</span>
              </button>
            )}
            <div className="max-w-full min-w-48 flex-1">
              <EditableExplanation
                kind="group"
                name={group.label}
                explanation={group.explanation}
                emptyText="Describe this group"
                placeholder={`What you've done with ${group.label} overall: the kind of work, for how long, at what scale.`}
              />
            </div>
          </div>
          <div>
            {fetcher.data?.ok === false && (
              <p role="alert" className="ps-6 text-sm text-destructive">
                {fetcher.data.error}
              </p>
            )}
            {reorder.state === "idle" && reorder.data?.ok === false && (
              <p role="alert" className="ps-6 text-sm text-destructive">
                {reorder.data.error}
              </p>
            )}
          </div>
          <ConfirmRemove
            open={confirmRemove}
            onOpenChange={setConfirmRemove}
            title={`Delete ${group.label}?`}
            description={`This removes the group and its ${group.items.length} ${group.items.length === 1 ? "skill" : "skills"} from your skill list, with their ratings and context. Resumes you already tailored keep their own copy.`}
            confirmText="Delete group"
            onConfirm={() => submit({ intent: "remove-group" })}
          />
        </TableCell>
        <TableCell className="align-top">
          <RatingInput kind="group" name={group.label} rating={group.rating} />
        </TableCell>
        <TableCell className="ps-0 pe-2 text-end align-top">
          <ItemMenu
            label={`Actions for ${group.label}`}
            first={index === 0}
            last={index === count - 1}
            removeText="Delete group"
            onRename={() => setRenaming(true)}
            onMove={(direction) => submit({ intent: "move-group", direction })}
            onRemove={() =>
              group.items.length > 0 || group.rating || group.explanation ? setConfirmRemove(true) : submit({ intent: "remove-group" })
            }
          />
        </TableCell>
      </TableRow>

      {open && (
        <TableRow className={row}>
          {/* Spans the group, confidence and actions columns, so the skills' own confidence and actions line up under the group's. */}
          <TableCell colSpan={3} className="ps-1 pe-0 pt-0 align-top whitespace-normal">
            {/* No header row: the widths are on the first row's cells. The last row is always an empty one for adding a skill. */}
            <div id={skillsId} className="mb-1 rounded-s-lg border">
              <Table className="table-fixed">
                <TableBody>
                  {items.map((skill, i) => (
                    <SkillRow
                      key={skill.name}
                      group={group.label}
                      skill={skill}
                      index={i}
                      first={i === 0}
                      last={i === items.length - 1}
                      drag={skillDrag}
                    />
                  ))}
                  <NewSkillRow group={group.label} />
                </TableBody>
              </Table>
            </div>
          </TableCell>
        </TableRow>
      )}
    </TableBody>
  )
}

/** The drag data types for skill and group rows, so each is a drop target only for its own kind. */
const SKILL_DRAG_TYPE = "application/x-anvil-skill"
const GROUP_DRAG_TYPE = "application/x-anvil-skill-group"

/** A list as it will be once a pending drop saves: the item named in `field` moved to `position`. */
function pendingOrder<T>(list: T[], nameOf: (item: T) => string, formData: FormData | undefined, field: string): T[] {
  const name = formData?.get(field)
  const position = Number(formData?.get("position"))
  const from = list.findIndex((item) => nameOf(item) === name)
  if (from === -1 || !Number.isInteger(position)) return list
  const next = [...list]
  next.splice(position, 0, ...next.splice(from, 1))
  return next
}

type DragReorder = ReturnType<typeof useDragReorder>

/**
 * Dragging rows of a list by their handles: which row it came from, and where
 * it would land (an index into the list as it is, before the row is taken
 * out). `onMove` gets the row's old index and its new one.
 */
function useDragReorder(length: number, onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<{ from: number; insert: number | null } | null>(null)
  /** Where the dragged row ends up once it's taken out of the list. */
  const target = drag && drag.insert !== null ? (drag.insert > drag.from ? drag.insert - 1 : drag.insert) : null

  return {
    dragging: (i: number) => drag?.from === i,
    /** The line that marks the drop spot: above or below row i. */
    dropEdge: (i: number): "top" | "bottom" | null => {
      if (!drag || drag.insert === null || target === drag.from) return null
      if (drag.insert === i) return "top"
      if (drag.insert === length && i === length - 1) return "bottom"
      return null
    },
    start: (i: number) => setDrag({ from: i, insert: null }),
    /** The pointer is over row i's top half (false) or bottom half (true). Returns whether it can drop here. */
    over: (i: number, after: boolean) => {
      // A row from another list can't be dropped here.
      if (!drag) return false
      setDrag({ ...drag, insert: after ? i + 1 : i })
      return true
    },
    end: () => setDrag(null),
    drop: () => {
      if (drag && target !== null && target !== drag.from) onMove(drag.from, target)
      setDrag(null)
    },
  }
}

/** A dragged row fades; the drop spot shows as a line on a row's top or bottom edge. */
function dragRowClass(drag: DragReorder, i: number) {
  const edge = drag.dropEdge(i)
  return cn(
    drag.dragging(i) && "opacity-40",
    edge === "top" && "shadow-[inset_0_2px_0_0_var(--color-primary)]",
    edge === "bottom" && "shadow-[inset_0_-2px_0_0_var(--color-primary)]",
  )
}

/** Makes row i (a row, or a group's body) a drop target for rows dragged with the given data type. */
function dropTargetProps(type: string, drag: DragReorder, i: number) {
  return {
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes(type)) return
      // A skill row sits inside its group's row: the innermost row handles it.
      e.stopPropagation()
      const box = e.currentTarget.getBoundingClientRect()
      if (!drag.over(i, e.clientY > box.top + box.height / 2)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = "move"
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes(type)) return
      e.stopPropagation()
      e.preventDefault()
      drag.drop()
    },
  }
}

/** The handle to drag row i by. Dragging is for the mouse; the "…" menu's Move up / Move down does the same from the keyboard. */
function DragHandle({
  type,
  value,
  drag,
  index,
  dragImage = "tr",
}: {
  type: string
  value: string
  drag: DragReorder
  index: number
  /** The element around the handle to show while dragging. */
  dragImage?: "tr" | "tbody"
}) {
  return (
    <span
      draggable
      aria-hidden
      title="Drag to reorder"
      onDragStart={(e) => {
        // A skill's handle sits inside its group's row: don't start dragging the group too.
        e.stopPropagation()
        e.dataTransfer.effectAllowed = "move"
        e.dataTransfer.setData(type, value)
        const row = e.currentTarget.closest(dragImage)
        if (row) e.dataTransfer.setDragImage(row, 16, Math.min(row.offsetHeight / 2, 24))
        drag.start(index)
      }}
      onDragEnd={(e) => {
        e.stopPropagation()
        drag.end()
      }}
      className="flex size-8 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
    >
      <IconGripVertical className="size-4" />
    </span>
  )
}

function SkillRow({
  group,
  skill,
  index,
  first,
  last,
  drag,
}: {
  group: string
  skill: Skill
  index: number
  first: boolean
  last: boolean
  drag: DragReorder
}) {
  const [renaming, setRenaming] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const fetcher = useFetcher<SkillsAction>()
  const submit = (fields: Record<string, string>) =>
    fetcher.submit({ group, skill: skill.name, ...fields }, { method: "post" })

  return (
    <TableRow className={cn("relative hover:bg-transparent", dragRowClass(drag, index))} {...dropTargetProps(SKILL_DRAG_TYPE, drag, index)}>
      {/* The skills table has no header: these widths set its columns. */}
      <TableCell className="w-10 ps-2 pe-0 align-top">
        <DragHandle type={SKILL_DRAG_TYPE} value={skill.name} drag={drag} index={index} />
      </TableCell>
      <TableCell className="ps-1 align-top whitespace-normal">
        {/* Name and context side by side; the context wraps under the name when there's no room. */}
        <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-0.5">
          {renaming ? (
            <div className="min-w-64 flex-1">
              <RenameForm
                intent="rename-skill"
                fields={{ group, skill: skill.name }}
                field="name"
                initial={skill.name}
                label={`New name for ${skill.name}`}
                onDone={() => setRenaming(false)}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRenaming(true)}
              aria-label={`Rename ${skill.name}`}
              className="group/edit flex max-w-full items-start gap-1.5 rounded-md px-1 py-1 text-start font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="min-w-0 break-words">{skill.name}</span>
              <IconPencil className="mt-0.5 size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover/edit:opacity-100 group-focus-visible/edit:opacity-100" />
            </button>
          )}
          <div className="max-w-full min-w-48 flex-1">
            <EditableExplanation
              kind="skill"
              name={skill.name}
              explanation={skill.explanation}
              emptyText="Add context"
              placeholder={`Where you used ${skill.name}, for how long, and what you built with it.`}
            />
          </div>
        </div>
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
      <TableCell className="w-56 align-top">
        <RatingInput kind="skill" name={skill.name} rating={skill.rating} />
      </TableCell>
      <TableCell className="w-12 ps-0 pe-2 text-end align-top">
        <ItemMenu
          label={`Actions for ${skill.name}`}
          first={first}
          last={last}
          removeText="Remove skill"
          onRename={() => setRenaming(true)}
          onMove={(direction) => submit({ intent: "move-skill", direction })}
          onRemove={() => (skill.rating || skill.explanation ? setConfirmRemove(true) : submit({ intent: "remove-skill" }))}
        />
      </TableCell>
    </TableRow>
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

/**
 * The empty last row of a group's table: type a skill's name and it's added to
 * the end of the group when you press Enter or leave the field. The row then
 * empties again for the next one; Escape clears it.
 */
function NewSkillRow({ group }: { group: string }) {
  const fetcher = useFetcher<SkillsAction>()
  const [name, setName] = useState("")
  // What was sent last, so leaving the field after a failed save doesn't send it again.
  const [sent, setSent] = useState<string | null>(null)
  const saving = fetcher.state !== "idle"
  const failed = !saving && fetcher.data?.ok === false && sent === name.trim()

  // Empty the row once the skill is saved (the loader lists it above by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      setName("")
      setSent(null)
    }
  }, [fetcher.state, fetcher.data])

  const save = () => {
    const skill = name.trim()
    if (!skill || saving || skill === sent) return
    setSent(skill)
    fetcher.submit({ intent: "add-skill", group, skill }, { method: "post" })
  }

  return (
    <TableRow className="hover:bg-transparent">
      {/* Sized like the handle column: with no skills yet, this row sets the column widths. */}
      <TableCell className="w-10 ps-2 pe-0 align-top">
        <span aria-hidden className="flex size-8 items-center justify-center text-muted-foreground/60">
          <IconPlus className="size-4" />
        </span>
      </TableCell>
      <TableCell colSpan={3} className="ps-1 align-top whitespace-normal">
        <Input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            if (failed) setSent(null)
          }}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              save()
            }
            if (e.key === "Escape") setName("")
          }}
          readOnly={saving}
          maxLength={200}
          placeholder="Add a skill"
          aria-label={`New skill for ${group}`}
          aria-invalid={failed || undefined}
          className="h-8 max-w-xs min-w-48 border-transparent bg-transparent px-1 shadow-none hover:border-input focus-visible:border-input"
        />
        {failed && (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {fetcher.data?.ok === false && fetcher.data.error}
          </p>
        )}
      </TableCell>
    </TableRow>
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
