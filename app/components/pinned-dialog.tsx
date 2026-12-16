import { createContext, useContext } from "react"
import { cn } from "cn"

import {
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
} from "~/components/ui/alert-dialog"
import { DialogContent, DialogFooter, DialogHeader } from "~/components/ui/dialog"
import { useScrollEdges } from "~/hooks/use-scroll-edges"

/**
 * The popup layout from .claude/rules/dialog-layout.md: the popup is never
 * taller than the window, its header (title and description) stays at the top,
 * its footer (the call to action) stays at the bottom, and only the body
 * scrolls between them, so its scrollbar stays clear of the header and
 * footer. A divider under the header shows once the body is scrolled, and
 * one above the footer while there's more below.
 *
 * Use PinnedDialogContent (or PinnedAlertDialogContent) in place of the
 * stock content, and put PinnedDialogHeader, PinnedDialogBody and
 * PinnedDialogFooter in it, in that order. Each is optional, and they can
 * sit inside a <form> or <Tabs> (give it `flex flex-1 flex-col`): whatever
 * wraps the body is allowed to shrink, so the body is the part that scrolls.
 * `pin` says which of them stay put: with only one pinned, or "none", the
 * whole area scrolls instead and the pinned part sticks to its edge. `note` is a muted bar under
 * everything, always in view (a link to the page where the rest is managed).
 */

type Pin = "both" | "header" | "footer" | "none"

const PinnedContext = createContext<{
  kind: "dialog" | "alert"
  pin: Pin
  top: boolean
  bottom: boolean
  /** With both pinned, the body is what scrolls, and takes this ref. */
  bodyRef: ((el: HTMLDivElement | null) => void) | null
}>({
  kind: "dialog",
  pin: "both",
  top: false,
  bottom: false,
  bodyRef: null,
})

type LayoutProps = {
  /** Which parts stay in view while the body scrolls. Default: both. */
  pin?: Pin
  /** A muted bar at the very bottom, always in view. */
  note?: React.ReactNode
}

/** The stock DialogContent, laid out as a pinned popup. */
export function PinnedDialogContent({
  pin = "both",
  note,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogContent> & LayoutProps) {
  return (
    <DialogContent className={cn(POPUP, className)} {...props}>
      <Scroller kind="dialog" pin={pin} note={note}>
        {children}
      </Scroller>
    </DialogContent>
  )
}

/** The stock AlertDialogContent, laid out as a pinned popup. */
export function PinnedAlertDialogContent({
  pin = "both",
  note,
  className,
  children,
  ...props
}: React.ComponentProps<typeof AlertDialogContent> & LayoutProps) {
  return (
    <AlertDialogContent className={cn(POPUP, className)} {...props}>
      <Scroller kind="alert" pin={pin} note={note}>
        {children}
      </Scroller>
    </AlertDialogContent>
  )
}

/**
 * Capped at the window, padding moved onto the parts; the scroll area inside takes the overflow.
 * The stock close button is lifted above the pinned header, which would otherwise cover it.
 *
 * While a popup opened from this one is up (the close guard's "Discard your changes?"), a
 * backdrop like the stock one covers this popup: Base UI leaves a nested popup's own backdrop
 * out, so without it this popup would sit undimmed and clickable behind the new one.
 */
const POPUP = cn(
  "flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 [&>[data-slot=dialog-close]]:z-20",
  "after:pointer-events-none after:absolute after:inset-0 after:z-30 after:bg-black/30 after:opacity-0 after:transition-opacity after:duration-100 supports-backdrop-filter:after:backdrop-blur-sm",
  "data-nested-dialog-open:after:pointer-events-auto data-nested-dialog-open:after:opacity-100",
)

function Scroller({
  kind,
  pin,
  note,
  children,
}: {
  kind: "dialog" | "alert"
  pin: Pin
  note: React.ReactNode
  children: React.ReactNode
}) {
  const scroll = useScrollEdges<HTMLDivElement>()
  // With both pinned, only the body scrolls, so its scrollbar stays clear of the header and footer.
  // Otherwise the whole area scrolls and the pinned part sticks to its edge.
  const bodyScrolls = pin === "both"
  return (
    <PinnedContext.Provider
      value={{ kind, pin, top: scroll.top, bottom: scroll.bottom, bodyRef: bodyScrolls ? scroll.ref : null }}
    >
      {bodyScrolls ? (
        // Whatever wraps the body (a <form>, <Tabs>) may shrink, so the body is the part that gives way and scrolls.
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden [&_:has([data-pinned-body])]:min-h-0">
          {children}
        </div>
      ) : (
        // Scroll padding, so a field focused by Tab isn't left under the pinned header or footer.
        <div ref={scroll.ref} className="flex min-h-0 flex-1 scroll-py-24 flex-col overflow-y-auto">
          {children}
        </div>
      )}
      {note && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-muted/40 px-6 py-3 text-xs text-muted-foreground">
          {note}
        </div>
      )}
    </PinnedContext.Provider>
  )
}

/** The title and description, and anything else that should stay in view up top (a tab bar). */
export function PinnedDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  const { kind, pin, top } = useContext(PinnedContext)
  const pinned = pin === "both" || pin === "header"
  const Header = kind === "alert" ? AlertDialogHeader : DialogHeader
  return (
    <Header
      className={cn(
        // pe-14 keeps the title clear of the close button.
        "shrink-0 border-b border-transparent bg-popover px-6 pt-6 pb-4 transition-colors",
        kind === "dialog" && "pe-14",
        pinned && pin !== "both" && "sticky top-0 z-10",
        pinned && top && "border-border",
        className,
      )}
      {...props}
    />
  )
}

/** What scrolls: fields, lists, text. Stacked with a gap, like the stock popup. */
export function PinnedDialogBody({ className, ...props }: React.ComponentProps<"div">) {
  const { bodyRef } = useContext(PinnedContext)
  return (
    <div
      ref={bodyRef ?? undefined}
      data-pinned-body=""
      className={cn("flex flex-1 flex-col gap-4 px-6 py-5", bodyRef && "min-h-0 overflow-y-auto", className)}
      {...props}
    />
  )
}

/**
 * The buttons, in the stock footer's layout (className goes to that row).
 * `notice` sits above the row and stays in view with it: a hint about what
 * the button does, or an error.
 */
export function PinnedDialogFooter({
  className,
  notice,
  ...props
}: React.ComponentProps<"div"> & { notice?: React.ReactNode }) {
  const { kind, pin, bottom } = useContext(PinnedContext)
  const pinned = pin === "both" || pin === "footer"
  const Footer = kind === "alert" ? AlertDialogFooter : DialogFooter
  return (
    <div
      className={cn(
        "mt-auto flex shrink-0 flex-col gap-3 border-t border-transparent bg-popover px-6 py-4 transition-colors",
        pinned && pin !== "both" && "sticky bottom-0 z-10",
        pinned && bottom && "border-border",
      )}
    >
      {notice}
      <Footer className={className} {...props} />
    </div>
  )
}
