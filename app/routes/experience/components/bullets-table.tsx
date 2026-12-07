import { useEffect, useState } from "react"
import { useFetcher, useRouteLoaderData } from "react-router"
import { IconNotes, IconPencil, IconPlus, IconSparkles } from "@tabler/icons-react"
import { cn } from "cn"

import { openClaudeChat, useClaudeChatAvailable } from "~/components/app-shell/claude-chat"
import { DragHandle, dragRowClass, dropTargetProps, pendingOrder, useDragReorder, type DragReorder } from "~/components/drag-reorder"
import { ConfirmRemove, ItemMenu } from "~/components/item-menu"
import { entryKeys } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Table, TableBody, TableCell, TableRow } from "~/components/ui/table"
import { Textarea } from "~/components/ui/textarea"
import { writeBulletPrompt } from "~/lib/claude-prompts"
import { MAX_BULLET, MAX_BULLET_NOTE } from "~/lib/resume-limits"
import type { Finding } from "~/lib/resume-check"
import type { SectionAction } from "~/lib/resume-section-action.server"
import type { loader as rootLoader } from "~/root"
import { FindingLines } from "./role-findings"

/** The drag data type for bullet rows, so they drop only on bullets. */
const BULLET_DRAG_TYPE = "application/x-anvil-bullet"

type Bullet = {
  text: string
  /** The user's private context on it ("" for none): never printed, read by Claude. */
  note: string
  /** Its place in the role as saved. */
  index: number
}

/**
 * A role's bullets as a table, like the Skills page's: a handle to drag a
 * bullet to another place, its text (click to edit it in place) with the
 * user's private context under it, a button to add or edit that context,
 * one that asks Claude to help with the bullet, and a menu to edit, move or
 * delete it.
 * The last row is always an empty one for adding a bullet. Each change
 * saves on its own.
 */
export function BulletsTable({
  roleIndex,
  roleName,
  bullets,
  notes,
  findings,
}: {
  roleIndex: number
  roleName: string
  bullets: string[]
  /** Each bullet's context, by place ("" for none). */
  notes: string[]
  /** The resume check's findings about these bullets (each has its bullet's place). */
  findings: Finding[]
}) {
  const reorder = useFetcher<SectionAction>()
  // While a drop saves, show the bullet where it was dropped.
  const items = pendingOrder(
    bullets.map((text, index): Bullet => ({ text, note: notes[index] ?? "", index })),
    (b, _, name) => String(b.index) === name,
    reorder.formData,
    "bullet",
  )
  const keys = entryKeys(items.map((b) => b.text))
  const drag = useDragReorder(items.length, (from, to) =>
    reorder.submit(
      { intent: "move-bullet-to", index: String(roleIndex), bullet: String(items[from].index), position: String(to) },
      { method: "post" },
    ),
  )

  return (
    <div className="flex flex-col gap-1">
      {/* No header row: the widths are on the first row's cells. */}
      <div className="rounded-lg border">
        <Table className="table-fixed">
          <TableBody>
            {items.map((bullet, i) => (
              <BulletRow
                key={keys[i]}
                roleIndex={roleIndex}
                roleName={roleName}
                bullet={bullet}
                others={items.filter((b) => b !== bullet).map((b) => b.text)}
                findings={findings.filter((f) => f.bullet === bullet.index)}
                position={i}
                last={i === items.length - 1}
                drag={drag}
              />
            ))}
            <NewBulletRow roleIndex={roleIndex} roleName={roleName} />
          </TableBody>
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

function BulletRow({
  roleIndex,
  roleName,
  bullet,
  others,
  findings,
  position,
  last,
  drag,
}: {
  roleIndex: number
  roleName: string
  bullet: Bullet
  /** The role's other bullets, for the request to Claude. */
  others: string[]
  /** The resume check's findings about this bullet. */
  findings: Finding[]
  /** Its place in the table as shown (which moves while a drop saves). */
  position: number
  last: boolean
  drag: DragReorder
}) {
  const chat = useClaudeChatAvailable()
  const allowEstimates = useRouteLoaderData<typeof rootLoader>("root")?.allowEstimates ?? false
  const [editing, setEditing] = useState(false)
  const [editingNote, setEditingNote] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const fetcher = useFetcher<SectionAction>()
  const submit = (fields: Record<string, string>) =>
    fetcher.submit({ index: String(roleIndex), bullet: String(bullet.index), ...fields }, { method: "post" })
  const label = `bullet ${position + 1}`

  return (
    <TableRow
      className={cn("hover:bg-transparent", dragRowClass(drag, position))}
      {...dropTargetProps(BULLET_DRAG_TYPE, drag, position)}
    >
      {/* The table has no header: these widths set its columns. */}
      <TableCell className="w-10 ps-2 pe-0 align-top">
        <DragHandle type={BULLET_DRAG_TYPE} value={String(bullet.index)} drag={drag} index={position} />
      </TableCell>
      <TableCell className="ps-1 align-top whitespace-normal">
        {editing ? (
          <TextEditor
            fields={{ intent: "edit-bullet", index: String(roleIndex), bullet: String(bullet.index) }}
            name="text"
            initial={bullet.text}
            maxLength={MAX_BULLET}
            label={`Edit ${label}`}
            onDone={() => setEditing(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`Edit ${label}: ${bullet.text}`}
            className="group/edit flex w-full items-start gap-1.5 rounded-md px-1 py-1 text-start text-sm leading-relaxed outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="min-w-0 flex-1 break-words">{bullet.text}</span>
            <IconPencil className="mt-1 size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover/edit:opacity-100 group-focus-visible/edit:opacity-100" />
          </button>
        )}
        {editingNote ? (
          <TextEditor
            fields={{ intent: "note-bullet", index: String(roleIndex), bullet: String(bullet.index) }}
            name="note"
            initial={bullet.note}
            maxLength={MAX_BULLET_NOTE}
            optional
            label={`Context for ${label}`}
            placeholder="What's behind this bullet: the problem, your part in it, the tools, the scale, the result. Only Claude sees this; it never prints on your resume."
            onDone={() => setEditingNote(false)}
          />
        ) : (
          bullet.note && (
            <button
              type="button"
              onClick={() => setEditingNote(true)}
              aria-label={`Context for ${label}: ${bullet.note}. Click to edit.`}
              title="Private context for Claude. Never printed on your resume."
              className="flex max-w-full items-start gap-1.5 rounded-md px-1 py-0.5 text-start text-xs text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <IconNotes className="mt-px size-3.5 shrink-0" />
              <span className="whitespace-pre-line break-words">{bullet.note}</span>
            </button>
          )
        )}
        {!editing && <FindingLines findings={findings} className="px-1 pt-0.5 pb-1" />}
        {fetcher.data?.ok === false && (
          <p role="alert" className="px-1 text-sm text-destructive">
            {fetcher.data.error}
          </p>
        )}
        <ConfirmRemove
          open={confirmRemove}
          onOpenChange={setConfirmRemove}
          title={`Delete ${label}?`}
          description={`This removes it${bullet.note ? ", and its context," : ""} from your ${roleName} role. Resumes you already tailored keep their own copy.`}
          confirmText="Delete bullet"
          onConfirm={() => submit({ intent: "remove-bullet" })}
        />
      </TableCell>
      <TableCell className="w-10 px-0 align-top">
        <Button
          variant="ghost"
          size="icon-sm"
          className={bullet.note ? "text-foreground" : "text-muted-foreground"}
          title={bullet.note ? "Edit the context for Claude" : "Add context for Claude: what's behind this bullet. Never printed on your resume."}
          aria-label={`${bullet.note ? "Edit" : "Add"} context for ${label}`}
          aria-pressed={editingNote}
          onClick={() => setEditingNote(!editingNote)}
        >
          <IconNotes />
        </Button>
      </TableCell>
      {/* Sits empty without the chat, so the menu column stays put. */}
      <TableCell className="w-10 px-0 align-top">
        {chat && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-primary"
            title="Ask Claude to improve this bullet"
            aria-label={`Ask Claude to improve ${label}`}
            onClick={() => openClaudeChat(writeBulletPrompt(roleName, bullet.text, others, allowEstimates, bullet.note, findings.map((f) => f.message)))}
          >
            <IconSparkles />
          </Button>
        )}
      </TableCell>
      <TableCell className="w-12 ps-0 pe-2 text-end align-top">
        <ItemMenu
          label={`Actions for ${label}`}
          first={position === 0}
          last={last}
          renameText="Edit"
          removeText="Delete bullet"
          onRename={() => setEditing(true)}
          onMove={(direction) => submit({ intent: "move-bullet", direction })}
          onRemove={() => setConfirmRemove(true)}
        />
      </TableCell>
    </TableRow>
  )
}

/**
 * Edits a bullet, or its context, in place. Closes once it's saved, or on
 * Cancel / Escape; Cmd/Ctrl+Enter saves. An `optional` one can be saved empty
 * (clearing it).
 */
function TextEditor({
  fields,
  name,
  initial,
  maxLength,
  optional = false,
  label,
  placeholder,
  onDone,
}: {
  fields: Record<string, string>
  name: string
  initial: string
  maxLength: number
  optional?: boolean
  label: string
  placeholder?: string
  onDone: () => void
}) {
  const fetcher = useFetcher<SectionAction>()
  const [text, setText] = useState(initial)
  const saving = fetcher.state !== "idle"
  const dirty = text.trim() !== initial && (optional || text.trim() !== "")

  // Close when the save goes through (the loader has the new text by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onDone()
  }, [fetcher.state, fetcher.data, onDone])

  return (
    <fetcher.Form method="post" className="flex flex-col gap-2 py-1">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Textarea
        name={name}
        rows={3}
        autoFocus
        maxLength={maxLength}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone()
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit()
        }}
        aria-label={label}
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
 * The empty last row of a role's bullets: type a bullet and it's added to the
 * end of the role when you press Enter or leave the field. The row then
 * empties again for the next one; Escape clears it.
 */
function NewBulletRow({ roleIndex, roleName }: { roleIndex: number; roleName: string }) {
  const fetcher = useFetcher<SectionAction>()
  const [text, setText] = useState("")
  // What was sent last, so leaving the field after a failed save doesn't send it again.
  const [sent, setSent] = useState<string | null>(null)
  const saving = fetcher.state !== "idle"
  const failed = !saving && fetcher.data?.ok === false && sent === text.trim()

  // Empty the row once the bullet is saved (the loader lists it above by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      setText("")
      setSent(null)
    }
  }, [fetcher.state, fetcher.data])

  const save = () => {
    const bullet = text.trim()
    if (!bullet || saving || bullet === sent) return
    setSent(bullet)
    fetcher.submit({ intent: "add-bullet", index: String(roleIndex), text: bullet }, { method: "post" })
  }

  return (
    <TableRow className="hover:bg-transparent">
      {/* Sized like the handle column: with no bullets yet, this row sets the column widths. */}
      <TableCell className="w-10 ps-2 pe-0 align-top">
        <span aria-hidden className="flex size-8 items-center justify-center text-muted-foreground/60">
          <IconPlus className="size-4" />
        </span>
      </TableCell>
      <TableCell colSpan={4} className="ps-1 align-top whitespace-normal">
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (failed) setSent(null)
          }}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              save()
            }
            if (e.key === "Escape") setText("")
          }}
          readOnly={saving}
          maxLength={MAX_BULLET}
          placeholder="Add a bullet: Led the migration of… using…, cutting… by…"
          aria-label={`New bullet for ${roleName}`}
          aria-invalid={failed || undefined}
          className="h-8 w-full border-transparent bg-transparent px-1 shadow-none hover:border-input focus-visible:border-input"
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
