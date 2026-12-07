import { useState } from "react"
import { IconGripVertical } from "@tabler/icons-react"
import { cn } from "cn"

// Reordering table rows by dragging a handle, shared by the Skills and
// Experience tables. Dragging is for the mouse; each row's "…" menu has
// Move up / Move down for the keyboard.

/** A list as it will be once a pending drop saves: the item `formData` names moved to its `position`. */
export function pendingOrder<T>(
  list: T[],
  matches: (item: T, index: number, name: FormDataEntryValue) => boolean,
  formData: FormData | undefined,
  field: string,
): T[] {
  const name = formData?.get(field)
  const position = Number(formData?.get("position"))
  if (name === null || name === undefined) return list
  const from = list.findIndex((item, i) => matches(item, i, name))
  if (from === -1 || !Number.isInteger(position)) return list
  const next = [...list]
  next.splice(position, 0, ...next.splice(from, 1))
  return next
}

export type DragReorder = ReturnType<typeof useDragReorder>

/**
 * Dragging rows of a list by their handles: which row it came from, and where
 * it would land (an index into the list as it is, before the row is taken
 * out). `onMove` gets the row's old index and its new one.
 */
export function useDragReorder(length: number, onMove: (from: number, to: number) => void) {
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
export function dragRowClass(drag: DragReorder, i: number) {
  const edge = drag.dropEdge(i)
  return cn(
    drag.dragging(i) && "opacity-40",
    edge === "top" && "shadow-[inset_0_2px_0_0_var(--color-primary)]",
    edge === "bottom" && "shadow-[inset_0_-2px_0_0_var(--color-primary)]",
  )
}

/** Makes row i (a row, or a group's body) a drop target for rows dragged with the given data type. */
export function dropTargetProps(type: string, drag: DragReorder, i: number) {
  return {
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes(type)) return
      // A row can sit inside another list's row: the innermost row handles it.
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

/** The handle to drag row i by. */
export function DragHandle({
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
        // A row's handle can sit inside an outer row that drags too: don't start dragging that one.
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
