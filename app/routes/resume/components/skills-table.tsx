import { useState } from "react"
import { useFetcher } from "react-router"
import { IconStar, IconStarFilled } from "@tabler/icons-react"
import { cn } from "cn"

import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { AddSkillsDialog } from "~/routes/resume/components/add-skills-dialog"
import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"
import { ManageButton } from "~/routes/resume/components/manage-button"
import type { RatedSkillGroup, SkillNote } from "~/lib/db/skills.server"
import { SKILL_RATING_LABELS, SKILL_RATINGS } from "~/lib/skill-ratings"

/**
 * The resume's skills as a collapsible table: one row per group, its
 * skills as chips. Hovering (or tapping) a group or skill that has a rating or
 * context shows them. Chips can be dragged to reorder them within their group.
 */
export function SkillsTable({ groups, alert }: { groups: RatedSkillGroup[]; alert?: React.ReactNode }) {
  return (
    <CollapsibleSection
      id="skills"
      title="Skills"
      alert={alert}
      meta={groups.length > 0 && `${groups.length} ${groups.length === 1 ? "group" : "groups"}`}
      actions={
        <>
          {/* With no skills yet, the button sits in the empty section instead. */}
          {groups.length > 0 && <AddSkillsDialog groups={groups.map((g) => g.label)} />}
          <ManageButton to="/skills" section="Skills" />
        </>
      }
    >
      {groups.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">Nothing here yet.</p>
          <AddSkillsDialog groups={[]} />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-0">Group</TableHead>
              <TableHead>Skills</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <TableRow key={group.label} className="hover:bg-transparent">
                <TableCell className="py-2.5 align-top font-medium">
                  <NoteHint name={group.label} note={group}>
                    {group.label}
                  </NoteHint>
                </TableCell>
                <TableCell className="py-2 whitespace-normal">
                  <SkillChips group={group} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CollapsibleSection>
  )
}

/** The drag data type for a skill chip, so only chips are drop targets for each other. */
const DRAG_TYPE = "application/x-anvil-skill-chip"

/**
 * A group's skills as chips that can be dragged into a new order (within the
 * group). The Skills page's Move up / Move down does the same from the keyboard.
 */
function SkillChips({ group }: { group: RatedSkillGroup }) {
  // Which chip is being dragged, and where it would land (an index into the
  // list as it is, before the chip is taken out).
  const [drag, setDrag] = useState<{ from: number; insert: number | null } | null>(null)
  const reorder = useFetcher<{ intent: string; error: string | null }>()

  // While a drop saves, show the chip where it was dropped.
  const items = (() => {
    const skill = reorder.formData?.get("skill")
    const position = Number(reorder.formData?.get("position"))
    const from = group.items.findIndex((s) => s.name === skill)
    if (from === -1) return group.items
    const list = [...group.items]
    list.splice(position, 0, ...list.splice(from, 1))
    return list
  })()

  /** Where the dragged chip ends up once it's taken out of the list. */
  const target = drag && drag.insert !== null ? (drag.insert > drag.from ? drag.insert - 1 : drag.insert) : null
  /** The line that marks the drop spot: before or after chip i. */
  const dropEdge = (i: number): "before" | "after" | null => {
    if (!drag || drag.insert === null || target === drag.from) return null
    if (drag.insert === i) return "before"
    if (drag.insert === items.length && i === items.length - 1) return "after"
    return null
  }
  const drop = () => {
    if (drag && target !== null && target !== drag.from) {
      reorder.submit(
        { intent: "move-skill-to", group: group.label, skill: items[drag.from].name, position: String(target) },
        { method: "post", action: "/resume" },
      )
    }
    setDrag(null)
  }
  const accepts = (e: React.DragEvent) => drag !== null && e.dataTransfer.types.includes(DRAG_TYPE)

  return (
    <ul
      className="flex flex-wrap gap-1.5"
      // The gaps between chips keep the last drop spot, so letting go there still drops.
      onDragOver={(e) => {
        if (!accepts(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
      }}
      onDrop={(e) => {
        if (!accepts(e)) return
        e.preventDefault()
        drop()
      }}
    >
      {items.map((skill, i) => {
        const edge = dropEdge(i)
        return (
          <li
            key={skill.name}
            draggable={items.length > 1}
            title={items.length > 1 ? "Drag to reorder" : undefined}
            className={cn(
              "relative",
              items.length > 1 && "cursor-grab active:cursor-grabbing",
              drag?.from === i && "opacity-40",
              // The drop spot: a bar in the gap before or after the chip.
              edge &&
                "after:pointer-events-none after:absolute after:inset-y-0.5 after:w-0.5 after:rounded-full after:bg-primary",
              edge === "before" && "after:-left-1",
              edge === "after" && "after:-right-1",
            )}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move"
              e.dataTransfer.setData(DRAG_TYPE, skill.name)
              setDrag({ from: i, insert: null })
            }}
            onDragOver={(e) => {
              if (!accepts(e)) return
              const box = e.currentTarget.getBoundingClientRect()
              const after = e.clientX > box.left + box.width / 2
              const insert = after ? i + 1 : i
              if (drag!.insert !== insert) setDrag({ ...drag!, insert })
            }}
            onDragEnd={() => setDrag(null)}
          >
            <NoteHint name={skill.name} note={skill} chip dragging={drag !== null}>
              {skill.name}
            </NoteHint>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * A group name or skill chip. With a rating or context it opens a popover on
 * hover and on tap (touch screens have no hover); without, it's plain text.
 */
function NoteHint({
  name,
  note,
  chip = false,
  dragging = false,
  children,
}: {
  name: string
  note: SkillNote
  chip?: boolean
  /** A chip is being dragged: hovering shouldn't open popovers meanwhile. */
  dragging?: boolean
  children: React.ReactNode
}) {
  const hasNote = note.rating !== null || Boolean(note.explanation)
  const look = chip
    ? "inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs"
    : "inline-flex items-center gap-1 rounded-md"

  if (!hasNote) return <span className={cn(look, chip && "text-muted-foreground")}>{children}</span>

  return (
    <Popover>
      <PopoverTrigger
        openOnHover={!dragging}
        delay={150}
        // A span, not a button: Firefox won't start a drag on a button inside a draggable chip.
        nativeButton={false}
        render={<span />}
        className={cn(
          look,
          "cursor-help outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          chip
            ? "text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 data-popup-open:border-primary/40 data-popup-open:bg-primary/10"
            : "underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 hover:decoration-foreground",
        )}
      >
        {children}
        {note.rating !== null && <IconStarFilled aria-hidden className="size-3 text-primary" />}
      </PopoverTrigger>
      <PopoverContent side="top" className="flex w-64 flex-col gap-2">
        <p className="font-medium">{name}</p>
        {note.rating !== null && (
          <div className="flex items-center gap-2" aria-label={`Rated ${note.rating} of 5, ${SKILL_RATING_LABELS[note.rating]}`}>
            <span className="flex" aria-hidden>
              {SKILL_RATINGS.map((value) => {
                const Star = value <= note.rating! ? IconStarFilled : IconStar
                return (
                  <Star
                    key={value}
                    className={cn("size-3.5", value <= note.rating! ? "text-primary" : "text-muted-foreground/50")}
                  />
                )
              })}
            </span>
            <span className="text-xs text-muted-foreground">{SKILL_RATING_LABELS[note.rating]}</span>
          </div>
        )}
        {note.explanation && <p className="text-xs leading-relaxed whitespace-pre-line text-muted-foreground">{note.explanation}</p>}
      </PopoverContent>
    </Popover>
  )
}
