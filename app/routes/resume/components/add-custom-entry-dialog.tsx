import { useEffect, useState } from "react"
import { Link, useFetcher } from "react-router"
import { IconArrowRight, IconCheck, IconPlus } from "@tabler/icons-react"

import { CustomEntryFields } from "~/components/resume-section/custom-entry-fields"
import { CloseGuardProvider, useCloseGuard, useCloseGuardBusy, useCloseGuardSaved } from "~/components/close-guard"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import { Label } from "~/components/ui/label"
import type { CustomSection } from "~/lib/db/profile.server"
import { fieldsForNewEntry } from "~/lib/custom-entry-fields"
import type { SectionAction } from "~/lib/resume-section-action.server"

/**
 * "Add entry", on the Resume page, for one of the user's own sections: a popup
 * that adds an entry through the section's page action (/sections/<id>). Name
 * and Description are always there; the optional fields start as the ones
 * the section's other entries use, and the "Add field" menu changes them.
 * New entries go at the end unless "Put it at the top" is ticked. With "Add
 * another" ticked the form starts over for the next entry; otherwise saving
 * closes the popup.
 */
export function AddCustomEntryDialog({ section }: { section: CustomSection }) {
  const [open, setOpen] = useState(false)
  // Bumped each time the popup opens, so the form starts empty.
  const [round, setRound] = useState(0)

  const guard = useCloseGuard({
    open,
    onOpenChange: (next: boolean) => {
      if (next) setRound((n) => n + 1)
      setOpen(next)
    },
  })

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <IconPlus />
            Add entry
          </Button>
        }
      />
      {/* The header, the footer and the link under it stay put; the fields scroll. */}
      <PinnedDialogContent
        className="sm:max-w-xl"
        note={
          <>
            <span>Edit, reorder and remove entries on the section's page.</span>
            <Link
              to={`/sections/${section.id}`}
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            >
              Manage {section.title}
              <IconArrowRight className="size-3.5" />
            </Link>
          </>
        }
        {...guard.contentProps}
      >
        <CloseGuardProvider guard={guard}>
          <EntryForm key={round} section={section} onDone={() => setOpen(false)} />
        </CloseGuardProvider>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}

function EntryForm({ section, onDone }: { section: CustomSection; onDone: () => void }) {
  // Bumped each time the form starts over for another entry.
  const [round, setRound] = useState(0)
  const [addAnother, setAddAnother] = useState(false)
  const [first, setFirst] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [saved, setSaved] = useState<string[]>([])
  // Fixed when the popup opens, so the fields don't change as entries are added.
  const [fields] = useState(() => fieldsForNewEntry(section.entries))
  const fetcher = useFetcher<SectionAction>()
  const saving = fetcher.state !== "idle"
  useCloseGuardBusy(saving)
  const markSaved = useCloseGuardSaved()
  const error = fetcher.data?.ok === false ? fetcher.data.error : null
  const action = `/sections/${section.id}`
  const hasEntries = section.entries.length > 0

  // Once a save goes through, close, or start over when adding another.
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data?.ok || pending === null) return
    setSaved((list) => [...list, pending])
    setPending(null)
    markSaved()
    if (addAnother) setRound((n) => n + 1)
    else onDone()
  }, [fetcher.state, fetcher.data])

  return (
    <>
      <PinnedDialogHeader>
        <DialogTitle>Add to {section.title}</DialogTitle>
        <DialogDescription>A name and a one-line description, plus any fields you add.</DialogDescription>
      </PinnedDialogHeader>

      <fetcher.Form
        method="post"
        action={action}
        className="flex flex-1 flex-col"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          setPending(String(form.get("title") ?? "").trim())
          fetcher.submit(form, { method: "post", action })
        }}
      >
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="index" value="new" />
        {first && <input type="hidden" name="position" value="first" />}

        <PinnedDialogBody>
          {saved.length > 0 && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm">
              <IconCheck className="size-4 shrink-0 text-primary" />
              <span>
                Added <span className="font-medium">{saved.at(-1)}</span>
                {saved.length > 1 && ` (${saved.length} entries so far)`}.
              </span>
            </p>
          )}

          <CustomEntryFields key={round} initialFields={fields} disabled={saving} />

          {hasEntries && (
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={first} onCheckedChange={(checked) => setFirst(checked === true)} disabled={saving} />
              Put it at the top
            </Label>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </PinnedDialogBody>

        <PinnedDialogFooter className="items-center sm:justify-between">
          <Label className="flex items-center gap-2 text-sm font-normal">
            <Checkbox checked={addAnother} onCheckedChange={(checked) => setAddAnother(checked === true)} />
            Add another
          </Label>
          <div className="flex gap-2">
            <DialogClose render={<Button type="button" variant="ghost" disabled={saving} />}>
              {saved.length > 0 ? "Done" : "Cancel"}
            </DialogClose>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Add entry"}
            </Button>
          </div>
        </PinnedDialogFooter>
      </fetcher.Form>
    </>
  )
}
