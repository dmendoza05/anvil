import { useEffect, useId, useState } from "react"
import { useFetcher } from "react-router"
import { IconChevronRight, IconPencil, IconPlus } from "@tabler/icons-react"
import { cn } from "cn"

import { ConfirmRemove, ItemMenu } from "~/components/item-menu"
import { Button } from "~/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "~/components/ui/collapsible"
import { Label } from "~/components/ui/label"
import { usePersistentOpen } from "~/lib/open-state"
import type { SectionAction } from "~/lib/resume-section-action.server"

/** Index of an entry in its section, or "new" for one being added. */
export type EntryIndex = number | "new"

/**
 * React keys for a section's entries, which have no ids. Keyed by content, an
 * entry keeps its own state when one above it is removed or moved, and
 * remounts (closing its editor) when it's saved with new content.
 */
export function entryKeys(entries: unknown[]): string[] {
  const seen = new Map<string, number>()
  return entries.map((entry) => {
    const json = JSON.stringify(entry)
    const n = seen.get(json) ?? 0
    seen.set(json, n + 1)
    return `${json}#${n}`
  })
}

/**
 * One entry of a resume section (a role, a project, a school): what it
 * shows, with an Edit button that swaps in its `editor`, and a menu to move or
 * delete it. With a body (`children`), clicking the header opens and closes
 * it; it starts open, and remembers being opened or closed. `header` sits inside that button, so use phrasing
 * elements (spans) in it, not headings or paragraphs.
 */
export function EntryCard({
  index,
  count,
  name,
  removeText,
  removeDescription,
  header,
  children,
  editor,
}: {
  index: number
  /** How many entries the section has, to know which can move. */
  count: number
  /** What the entry is called, for labels: "Senior Engineer at Acme". */
  name: string
  removeText: string
  removeDescription: string
  header: React.ReactNode
  children?: React.ReactNode
  editor: (onDone: () => void) => React.ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  // Remembered by name: an entry stays open or closed when it moves; renaming it starts it over.
  const [open, setOpen] = usePersistentOpen(`entry:${name}`)
  const fetcher = useFetcher<SectionAction>()
  const submit = (fields: Record<string, string>) => fetcher.submit({ index: String(index), ...fields }, { method: "post" })

  if (editing) {
    return <section className="rounded-xl border border-primary/40 p-4">{editor(() => setEditing(false))}</section>
  }

  const body = children && <div className="border-t p-4">{children}</div>

  return (
    <Collapsible open={open} onOpenChange={setOpen} render={<section className="rounded-xl border" />}>
      <div className="flex items-start justify-between gap-4 p-4">
        {body ? (
          // The header opens and closes the body; Edit and the menu sit outside it.
          <CollapsibleTrigger
            aria-label={`Show or hide ${name}`}
            className="group/trigger -m-1 flex min-w-0 flex-1 items-start gap-2 rounded-md p-1 text-start outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <IconChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]/trigger:rotate-90" />
            <span className="block min-w-0 flex-1">{header}</span>
          </CollapsibleTrigger>
        ) : (
          <div className="min-w-0 flex-1">{header}</div>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)} aria-label={`Edit ${name}`}>
            <IconPencil />
            Edit
          </Button>
          <ItemMenu
            label={`Actions for ${name}`}
            first={index === 0}
            last={index === count - 1}
            removeText={removeText}
            onMove={(direction) => submit({ intent: "move", direction })}
            onRemove={() => setConfirmRemove(true)}
          />
        </div>
      </div>
      {fetcher.data?.ok === false && (
        <p role="alert" className="px-4 pb-3 text-sm text-destructive">
          {fetcher.data.error}
        </p>
      )}
      {body && (
        <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0">
          {body}
        </CollapsibleContent>
      )}
      <ConfirmRemove
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`${removeText}?`}
        description={removeDescription}
        confirmText={removeText}
        onConfirm={() => submit({ intent: "remove" })}
      />
    </Collapsible>
  )
}

/**
 * The form that saves one entry: its fields, then Save and Cancel. Closes once
 * the save goes through, or on Cancel / Escape. Field names are the ones the
 * section's parser reads (see resume-sections.server.ts).
 */
export function EntryForm({
  index,
  onDone,
  submitText = "Save",
  first = false,
  className,
  children,
}: {
  index: EntryIndex
  onDone: () => void
  submitText?: string
  /** A new entry goes at the top of the list instead of the end. */
  first?: boolean
  className?: string
  children: React.ReactNode
}) {
  const fetcher = useFetcher<SectionAction>()
  const saving = fetcher.state !== "idle"

  // Close when the save goes through (the loader has the new entry by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onDone()
  }, [fetcher.state, fetcher.data, onDone])

  return (
    <fetcher.Form
      method="post"
      className={cn("flex flex-col gap-4", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone()
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit()
      }}
    >
      <input type="hidden" name="intent" value="save" />
      <input type="hidden" name="index" value={String(index)} />
      {first && <input type="hidden" name="position" value="first" />}
      {children}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Saving…" : submitText}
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

/** A labelled field in an entry's form. `children` gets the id to put on its control. */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string
  hint?: string
  className?: string
  children: (id: string) => React.ReactNode
}) {
  const id = useId()
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A dashed "Add …" box at the end of a section that opens an empty entry form in its place. */
export function AddEntry({ label, editor }: { label: string; editor: (onDone: () => void) => React.ReactNode }) {
  const [adding, setAdding] = useState(false)
  if (adding) return <AddEntryEditor>{editor(() => setAdding(false))}</AddEntryEditor>
  return (
    <div className="rounded-xl border border-dashed p-3">
      <AddEntryButton label={label} onClick={() => setAdding(true)} />
    </div>
  )
}

/** The "Add …" button on its own, for a page that places it (and its form) itself. */
export function AddEntryButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="outline" onClick={onClick}>
      <IconPlus />
      {label}
    </Button>
  )
}

/** The frame around an empty entry form being filled in. */
export function AddEntryEditor({ children }: { children: React.ReactNode }) {
  return <section className="rounded-xl border border-primary/40 p-4">{children}</section>
}
