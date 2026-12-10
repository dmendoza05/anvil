import { useEffect } from "react"
import { IconChevronRight } from "@tabler/icons-react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "~/components/ui/collapsible"
import { usePersistentOpen } from "~/lib/open-state"

/**
 * A section of the Resume or Cover letter page, in its own bordered card, whose heading opens and closes it. Starts open, and
 * remembers being opened or closed (see open-state.ts).
 * `meta` sits next to the title inside the toggle (a count, say); `actions`
 * sit at the end of the heading row, outside it, so they work while closed. `alert` sits at the top of
 * the content (the resume check's findings for the section). Each new `openSignal` opens it, for a
 * link elsewhere on the page that leads into it.
 */
export function CollapsibleSection({
  id,
  title,
  meta,
  actions,
  alert,
  openSignal,
  children,
}: {
  id: string
  title: string
  meta?: React.ReactNode
  actions?: React.ReactNode
  alert?: React.ReactNode
  openSignal?: number
  children: React.ReactNode
}) {
  const [open, setOpen] = usePersistentOpen(`resume:${id}`)
  useEffect(() => {
    if (openSignal) setOpen(true)
    // Only when a new signal comes in.
  }, [openSignal])
  return (
    <Collapsible open={open} onOpenChange={setOpen} render={<section id={id} className="scroll-mt-4 rounded-xl border bg-card p-5" />}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <CollapsibleTrigger className="group/trigger -ms-1 flex items-center gap-1.5 rounded-md px-1 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <IconChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]/trigger:rotate-90" />
          <h2 className="text-lg font-semibold">{title}</h2>
          {meta && <span className="text-sm text-muted-foreground tabular-nums">{meta}</span>}
        </CollapsibleTrigger>
        {actions && <div className="flex items-center gap-3">{actions}</div>}
      </div>
      {/* overflow-hidden is for the height animation; the gutter keeps hover highlights and focus rings unclipped. */}
      <CollapsibleContent className="-mx-2 -my-1 h-(--collapsible-panel-height) overflow-hidden px-2 py-1 transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0">
        {/* The gap under the heading is inside the panel, so a closed card has none. */}
        <div className="flex flex-col gap-4 pt-4">
          {alert}
          <div>{children}</div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
