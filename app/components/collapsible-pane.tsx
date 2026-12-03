import { useId, useState } from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { cn } from "~/lib/utils"

/**
 * Open/closed state for a pane that collapses only while the page's columns are
 * stacked (below xl). Spread `bodyProps` on the part that hides.
 */
export function usePaneToggle() {
  const id = useId()
  const [open, setOpen] = useState(true)
  return {
    open,
    toggle: () => setOpen((o) => !o),
    id,
    bodyProps: { id, className: open ? undefined : "max-xl:hidden" },
  }
}

/**
 * A pane title. Stacked (below xl) it's a toggle with a chevron at the right edge;
 * side by side, every pane shows, so it's a plain heading.
 */
export function PaneHeading({
  title,
  open,
  onToggle,
  controls,
  className,
}: {
  title: React.ReactNode
  open: boolean
  onToggle: () => void
  /** The id of the body it shows and hides. */
  controls: string
  className?: string
}) {
  return (
    <h2 className={cn("font-semibold", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={controls}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 text-left hover:text-foreground/80 xl:hidden"
      >
        {title}
        <IconChevronDown
          aria-hidden
          className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>
      <span className="hidden xl:inline">{title}</span>
    </h2>
  )
}

/** A titled pane whose body collapses while the columns are stacked. */
export function CollapsiblePane({
  title,
  className,
  headingClassName,
  children,
}: {
  title: React.ReactNode
  className?: string
  headingClassName?: string
  children: React.ReactNode
}) {
  const { open, toggle, id, bodyProps } = usePaneToggle()
  return (
    <section className={cn("flex flex-col gap-2", className)}>
      <PaneHeading title={title} open={open} onToggle={toggle} controls={id} className={headingClassName} />
      <div {...bodyProps}>{children}</div>
    </section>
  )
}
