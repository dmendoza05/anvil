import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { PinnedAlertDialogContent, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { useT } from "~/lib/i18n"

/**
 * Asks before a popup closes while it holds work: a save, AI reply or check
 * still in flight (`busy`), or something the user entered (typed, picked,
 * toggled) since it opened. Every way of closing asks: Escape, a click
 * outside, the X and the popup's own Cancel button (a DialogClose or
 * AlertDialogCancel goes through onOpenChange). A popup that closes because
 * it finished (its own setOpen(false) after a save) doesn't go through the
 * guard, so it never asks.
 *
 *   const guard = useCloseGuard({ open, onOpenChange: handleOpenChange, busy })
 *   <Dialog open={open} onOpenChange={guard.onOpenChange}>
 *     <PinnedDialogContent {...guard.contentProps}>
 *       …
 *       {guard.confirm}
 *     </PinnedDialogContent>
 *   </Dialog>
 *
 * The confirmation is rendered inside the popup's content, so Base UI nests it:
 * its backdrop doesn't close the popup under it.
 *
 * A form further down that holds the save (or an AI reply) reports it through
 * <CloseGuardProvider guard={guard}>: useCloseGuardBusy(busy) while it's in
 * flight, and useCloseGuardSaved() after a save, so what was saved no longer
 * counts as unsaved input (a form that starts over for "Add another").
 */

type Report = { setChildBusy: (key: string, busy: boolean) => void; markClean: () => void; markDirty: () => void }
const ReportContext = createContext<Report | null>(null)

/** Lets the forms inside a guarded popup report to its guard. */
export function CloseGuardProvider({ guard, children }: { guard: { report: Report }; children: React.ReactNode }) {
  return <ReportContext.Provider value={guard.report}>{children}</ReportContext.Provider>
}

/** Tells the popup's guard that this part has a save or reply in flight. */
export function useCloseGuardBusy(busy: boolean) {
  const report = useContext(ReportContext)
  const [key] = useState(() => Math.random().toString(36).slice(2))
  useEffect(() => {
    report?.setChildBusy(key, busy)
    return () => report?.setChildBusy(key, false)
  }, [report, key, busy])
}

/**
 * Returns a function to call when a control that fires no input event (a
 * Select, a date picker) changes: it counts as unsaved input.
 */
export function useCloseGuardDirty(): () => void {
  const report = useContext(ReportContext)
  return useCallback(() => report?.markDirty(), [report])
}

/** Returns a function to call after a save: what was entered so far is no longer unsaved. */
export function useCloseGuardSaved(): () => void {
  const report = useContext(ReportContext)
  return useCallback(() => report?.markClean(), [report])
}

type CancelableDetails = { cancel: () => void }

export function useCloseGuard<D extends CancelableDetails>({
  open,
  onOpenChange,
  busy: ownBusy = false,
  dirty: dirtyOverride,
  trackInput = true,
}: {
  open: boolean
  /** The popup's own handler: resets on open, closes on false. */
  onOpenChange: (open: boolean, details?: D) => void
  /** A save, AI reply or check is in flight. */
  busy?: boolean
  /** Whether there's unsaved input, when the popup knows better than the input tracking. */
  dirty?: boolean
  /** Count any input or change inside the popup as unsaved input. Default: true. */
  trackInput?: boolean
}) {
  const [touched, setTouched] = useState(false)
  const [asking, setAsking] = useState(false)
  // Which parts inside report a save or reply in flight (useCloseGuardBusy).
  const [busyParts, setBusyParts] = useState<string[]>([])
  // Each opening starts clean.
  useEffect(() => {
    if (open) {
      setTouched(false)
      setAsking(false)
    }
  }, [open])

  const setChildBusy = useCallback((key: string, value: boolean) => {
    setBusyParts((parts) =>
      value ? (parts.includes(key) ? parts : [...parts, key]) : parts.includes(key) ? parts.filter((k) => k !== key) : parts,
    )
  }, [])
  const markClean = useCallback(() => setTouched(false), [])
  const markDirty = useCallback(() => setTouched(true), [])
  // Stable, so the parts' effects don't re-run on every render.
  const report = useMemo<Report>(() => ({ setChildBusy, markClean, markDirty }), [setChildBusy, markClean, markDirty])

  const busy = ownBusy || busyParts.length > 0
  const dirty = dirtyOverride ?? (trackInput && touched)
  const holdsWork = busy || dirty

  const guardedOpenChange = useCallback(
    (next: boolean, details?: D) => {
      if (!next && holdsWork) {
        details?.cancel()
        setAsking(true)
        return
      }
      onOpenChange(next, details)
    },
    [holdsWork, onOpenChange],
  )

  /** For a button that cancels without going through the popup's onOpenChange. */
  const requestClose = useCallback(() => guardedOpenChange(false), [guardedOpenChange])

  const contentProps = trackInput ? { onInput: markDirty, onChange: markDirty } : {}

  const confirm = (
    <CloseConfirm
      open={asking}
      busy={busy}
      onKeep={() => setAsking(false)}
      onClose={() => {
        setAsking(false)
        onOpenChange(false)
      }}
    />
  )

  return { onOpenChange: guardedOpenChange, requestClose, markDirty, markClean, report, contentProps, confirm, dirty, busy }
}

function CloseConfirm({
  open,
  busy,
  onKeep,
  onClose,
}: {
  open: boolean
  busy: boolean
  onKeep: () => void
  onClose: () => void
}) {
  const t = useT()
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onKeep()}>
      <PinnedAlertDialogContent>
        <PinnedDialogHeader>
          <AlertDialogTitle>{busy ? t("closeGuard.busyTitle") : t("closeGuard.discardTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {busy ? t("closeGuard.busyDescription") : t("closeGuard.discardDescription")}
          </AlertDialogDescription>
        </PinnedDialogHeader>
        <PinnedDialogFooter>
          <AlertDialogCancel>{busy ? t("closeGuard.keepWaiting") : t("closeGuard.keepEditing")}</AlertDialogCancel>
          <Button type="button" variant="destructive" onClick={onClose}>
            {busy ? t("closeGuard.closeAnyway") : t("closeGuard.discard")}
          </Button>
        </PinnedDialogFooter>
      </PinnedAlertDialogContent>
    </AlertDialog>
  )
}
