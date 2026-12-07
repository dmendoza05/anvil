import { useImperativeHandle, useRef, useState } from "react"
import { IconClipboardText, IconGripVertical, IconListDetails, IconPlus } from "@tabler/icons-react"
import { cn } from "cn"

import { ItemMenu } from "~/components/item-menu"
import { Label } from "~/components/ui/label"
import { Table, TableBody, TableCell, TableRow } from "~/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { Textarea } from "~/components/ui/textarea"
import { MAX_BULLET } from "~/lib/resume-limits"

type Mode = "paste" | "list"
type Item = { id: number; text: string }

/** The drag data type for a responsibility row, so only rows are drop targets for each other. */
const DRAG_TYPE = "application/x-anvil-responsibility"

/** Pasted text → bullets: each new line starts one, without the bullet marks resumes and docs put in front. */
const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.replace(/^\s*[•●▪◦‣·\-–—*]\s*/, "").trim())
    .filter(Boolean)

/**
 * A role's responsibilities ("What you did") in one of two ways, switched with
 * tabs: paste or write them all in one box, a line each, or add them one at a
 * time, in a table where each can be dragged by its grip, or moved and
 * deleted from its "…" menu.
 * Like the Skills page's tables, the table's last row is always an empty one
 * for adding the next: Enter or leaving it adds what's typed, and it empties
 * again. Switching tabs carries what's written over. Posted as one "bullet"
 * field per responsibility, which is what the Experience action reads.
 */
/** What a parent can do with the input: add bullets to the end (from a helper, say), and read them. */
export type ResponsibilitiesHandle = {
  add: (bullets: string[]) => void
  bullets: () => string[]
}

export function ResponsibilitiesInput({
  id,
  disabled,
  defaultMode = "paste",
  switchable = true,
  ref,
}: {
  id: string
  disabled?: boolean
  /** The tab it opens on. */
  defaultMode?: Mode
  /** Whether to show the Paste all / One by one tabs. Without them it stays on `defaultMode`. */
  switchable?: boolean
  ref?: React.Ref<ResponsibilitiesHandle>
}) {
  const [mode, setMode] = useState<Mode>(defaultMode)
  const [text, setText] = useState("")
  const nextId = useRef(1)
  const [items, setItems] = useState<Item[]>([])
  // What's typed in the empty last row, not added yet.
  const [draft, setDraft] = useState("")
  const draftRef = useRef<HTMLTextAreaElement>(null)
  // The field to focus after the next render (a neighbouring one).
  const focusNext = useRef<number | null>(null)

  // A draft not added yet still counts, so saving with ⌘Enter from the last row keeps it.
  const bullets =
    mode === "paste" ? lines(text) : [...items.map((item) => item.text.trim()), draft.trim()].filter(Boolean)

  useImperativeHandle(ref, () => ({
    add: (added) => {
      const clean = added.map((b) => b.trim()).filter(Boolean)
      if (clean.length === 0) return
      if (mode === "paste") setText((t) => [t.trimEnd(), ...clean].filter(Boolean).join("\n"))
      else setItems((list) => [...list, ...clean.map((line) => ({ id: nextId.current++, text: line }))])
    },
    bullets: () => bullets,
  }))

  const switchTo = (next: Mode) => {
    if (next === mode) return
    if (next === "list") {
      setItems(lines(text).map((line) => ({ id: nextId.current++, text: line })))
      setDraft("")
    } else {
      setText(bullets.join("\n"))
    }
    setMode(next)
  }

  /** Adds the last row's text (one, or several pasted lines) to the end, and empties the row. */
  const addDraft = (value = draft) => {
    const added = lines(value)
    if (added.length > 0) setItems((list) => [...list, ...added.map((line) => ({ id: nextId.current++, text: line }))])
    setDraft("")
  }
  const remove = (index: number, focus = false) => {
    // Focus moves to the one above, else the one below, else the last row.
    if (focus) {
      focusNext.current = items[index - 1]?.id ?? items[index + 1]?.id ?? null
      if (focusNext.current === null) draftRef.current?.focus()
    }
    setItems((list) => list.filter((_, i) => i !== index))
  }
  /** Moves the one at `from` to `to`, shifting the ones between. */
  const moveTo = (from: number, to: number) =>
    setItems((list) => {
      if (to < 0 || to >= list.length || from === to) return list
      const next = [...list]
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })
  // The row whose grip is held (it can be dragged then), and the row it's over.
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const dragFrom = items.findIndex((item) => item.id === dragging)
  const update = (index: number, value: string) =>
    setItems((list) => list.map((item, i) => (i === index ? { ...item, text: value } : item)))

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={mode === "paste" ? id : `${id}-new`}>What you did</Label>
        {switchable && (
          <Tabs value={mode} onValueChange={(value) => switchTo(value as Mode)}>
            <TabsList aria-label="How to add what you did">
              <TabsTrigger value="paste" disabled={disabled}>
                <IconClipboardText />
                Paste all
              </TabsTrigger>
              <TabsTrigger value="list" disabled={disabled}>
                <IconListDetails />
                One by one
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>

      {bullets.map((bullet, i) => (
        <input key={i} type="hidden" name="bullet" value={bullet} />
      ))}

      {mode === "paste" ? (
        <>
          <Textarea
            id={id}
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Led the migration of… using…, cutting… by…\nBuilt…"}
            readOnly={disabled}
            aria-describedby={`${id}-hint`}
          />
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            Paste or write them all, starting each one on a new line. Bullet marks (•, -) are removed.
            {bullets.length > 0 && ` ${bullets.length} ${bullets.length === 1 ? "bullet" : "bullets"}.`}
          </p>
        </>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableBody>
                {items.map((item, i) => (
                  <TableRow
                    key={item.id}
                    // Only the grip starts a drag, so selecting text in the box still works.
                    draggable={dragging === item.id}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move"
                      e.dataTransfer.setData(DRAG_TYPE, String(item.id))
                    }}
                    onDragEnd={() => {
                      setDragging(null)
                      setOver(null)
                    }}
                    onDragOver={(e) => {
                      if (dragging === null || !e.dataTransfer.types.includes(DRAG_TYPE)) return
                      e.preventDefault()
                      e.dataTransfer.dropEffect = "move"
                      setOver(i)
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      const from = items.findIndex((it) => it.id === dragging)
                      if (from !== -1) moveTo(from, i)
                      setDragging(null)
                      setOver(null)
                    }}
                    className={cn(
                      "hover:bg-transparent",
                      dragging === item.id && "opacity-50",
                      // Where the dragged one would land: above this row when moving up, below when moving down.
                      over === i &&
                        dragFrom !== -1 &&
                        dragFrom !== i &&
                        (dragFrom > i
                          ? "shadow-[inset_0_2px_0_var(--color-primary)]"
                          : "shadow-[inset_0_-2px_0_var(--color-primary)]"),
                    )}
                  >
                    <TableCell className="w-0 px-2 py-2 align-middle">
                      <div className="flex items-center justify-center">
                        <span
                          role="presentation"
                          title="Drag to reorder"
                          onPointerDown={() => !disabled && setDragging(item.id)}
                          onPointerUp={() => setDragging(null)}
                          className={cn(
                            "flex size-6 items-center justify-center rounded-md text-muted-foreground",
                            disabled ? "opacity-50" : "cursor-grab hover:bg-muted active:cursor-grabbing",
                          )}
                        >
                          <IconGripVertical className="size-4" />
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="w-full px-2 py-2 whitespace-normal">
                      <Textarea
                        id={`${id}-${i}`}
                        rows={1}
                        // Grows with its wrapped text: ui/textarea's min-h-16 would hold it at three lines' height.
                        className="min-h-0"
                        ref={(el) => {
                          if (el && focusNext.current === item.id) {
                            focusNext.current = null
                            el.focus()
                          }
                        }}
                        value={item.text}
                        maxLength={MAX_BULLET}
                        // A bullet is one paragraph: a line break that gets in (pasted, say) becomes a space.
                        onChange={(e) => update(i, e.target.value.replace(/\s*\n\s*/g, " "))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
                            // Enter goes on to the last row, to add the next; Cmd/Ctrl+Enter still saves the form.
                            e.preventDefault()
                            draftRef.current?.focus()
                          } else if (e.key === "Backspace" && item.text === "") {
                            e.preventDefault()
                            remove(i, true)
                          }
                        }}
                        onPaste={(e) => {
                          // Pasting several lines into one field splits them into their own.
                          const pasted = lines(e.clipboardData.getData("text"))
                          if (pasted.length < 2) return
                          e.preventDefault()
                          const added = pasted.map((line) => ({ id: nextId.current++, text: line }))
                          focusNext.current = added.at(-1)!.id
                          setItems((list) => [
                            ...list.slice(0, i),
                            ...(item.text.trim() ? [item] : []),
                            ...added,
                            ...list.slice(i + 1),
                          ])
                        }}
                        aria-label={`Responsibility ${i + 1}`}
                        autoComplete="off"
                        readOnly={disabled}
                      />
                    </TableCell>
                    <TableCell className="w-0 px-1 py-2 text-center align-middle">
                      <ItemMenu
                        label={`Actions for responsibility ${i + 1}`}
                        first={i === 0}
                        last={i === items.length - 1}
                        removeText="Delete"
                        onMove={(direction) => moveTo(i, direction === "up" ? i - 1 : i + 1)}
                        onRemove={() => remove(i)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="hover:bg-transparent">
                  <TableCell className="w-0 px-2 py-2 align-middle">
                    <span
                      aria-hidden
                      className="mx-auto flex size-6 items-center justify-center text-muted-foreground/60"
                    >
                      <IconPlus className="size-4" />
                    </span>
                  </TableCell>
                  <TableCell colSpan={2} className="px-2 py-2 whitespace-normal">
                    <Textarea
                      ref={draftRef}
                      id={`${id}-new`}
                      rows={1}
                      value={draft}
                      maxLength={MAX_BULLET}
                      onChange={(e) => setDraft(e.target.value.replace(/\s*\n\s*/g, " "))}
                      onBlur={() => addDraft()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
                          e.preventDefault()
                          addDraft()
                        } else if (e.key === "Escape" && draft) {
                          // Clears the row; with nothing in it, Escape closes the popup as usual.
                          e.preventDefault()
                          e.stopPropagation()
                          setDraft("")
                        }
                      }}
                      onPaste={(e) => {
                        // Several pasted lines are added at once, one row each.
                        const pasted = e.clipboardData.getData("text")
                        if (lines(pasted).length < 2) return
                        e.preventDefault()
                        addDraft(draft.trim() ? `${draft}\n${pasted}` : pasted)
                      }}
                      placeholder={
                        items.length === 0 ? "Led the migration of… using…, cutting… by…" : "Add a responsibility"
                      }
                      aria-label="New responsibility"
                      autoComplete="off"
                      readOnly={disabled}
                      // Borderless until hovered or focused, like the Skills page's new-skill row.
                      className="min-h-0 border-transparent bg-transparent shadow-none hover:border-input focus-visible:border-input"
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">
            Type in the last row and press Enter to add each one. Drag a row by its grip, or use its ⋯ menu, to reorder.
          </p>
        </>
      )}
    </div>
  )
}
