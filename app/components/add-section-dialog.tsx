import { useEffect, useState } from "react"
import { useFetcher } from "react-router"
import { IconPlus } from "@tabler/icons-react"

import { useCloseGuard } from "~/components/close-guard"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { MAX_CUSTOM_SECTIONS, MAX_SECTION_TITLE } from "~/lib/resume-limits"

/** Headings people often add, offered as one-click names. */
const SUGGESTIONS = ["Languages", "Certifications", "Awards", "Volunteering", "Publications", "Courses", "Leadership"]

/**
 * "Add section", on the Resume page and as the + at the end of the sidebar's
 * The Forge: names a section of the user's own
 * (Certifications, Volunteering...). Saving adds it empty and opens its page,
 * where its entries are added. Every time the popup opens it starts empty.
 * With `action`, it posts to that page instead (an application's tailored resume): when that
 * page answers without moving on, the popup closes.
 */
export function AddSectionDialog({
  taken,
  projectsRemoved = false,
  trigger,
  action = "/resume",
  afterAdd = "You'll add its entries on the next page.",
  description = "A heading of your own, like Certifications or Volunteering. It prints on your resume.",
}: {
  /** The headings the user's own sections already have. */
  taken: string[]
  /** Projects was removed: offer it first, to add it back. */
  projectsRemoved?: boolean
  /**
   * What opens the popup, in place of the "Add section" button: given whether
   * no more sections can be added, and why, to disable it.
   */
  trigger?: (limit: { full: boolean; reason?: string }) => React.ReactElement
  /** The page whose action adds it (intent=add-section): the Resume page unless given. */
  action?: string
  /** The hint by the button: what happens once it's added. */
  afterAdd?: string
  description?: string
}) {
  const fetcher = useFetcher<{ intent: string; error: string | null }>()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const saving = fetcher.state !== "idle"
  // Projects doesn't count toward the limit: it's built in.
  const full = taken.length >= MAX_CUSTOM_SECTIONS && !projectsRemoved
  // Shown only for this round's tries: the popup starts clean each time it opens.
  const error = fetcher.state === "idle" && fetcher.data?.intent === "add-section" ? fetcher.data.error : null
  const reason = full ? `You can add at most ${MAX_CUSTOM_SECTIONS} sections of your own.` : undefined
  const guard = useCloseGuard({
    open,
    busy: saving,
    // A picked suggestion fills the name without typing, so the name itself says whether there's input.
    dirty: title.trim() !== "",
    onOpenChange: (next: boolean) => {
      if (next) {
        setTitle("")
        fetcher.reset()
      }
      setOpen(next)
    },
  })
  // Added without leaving the page (the Resume page moves on to the section's own page instead).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.intent === "add-section" && fetcher.data.error === null) setOpen(false)
  }, [fetcher.state, fetcher.data])
  const suggestions = [...(projectsRemoved ? ["Projects"] : []), ...SUGGESTIONS].filter((s) => !taken.some((t) => t.toLowerCase() === s.toLowerCase()))

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger
        render={
          trigger ? (
            trigger({ full, reason })
          ) : (
            <Button variant="outline" disabled={full} title={reason}>
              <IconPlus />
              Add section
            </Button>
          )
        }
      />
      <PinnedDialogContent className="sm:max-w-md">
        <PinnedDialogHeader>
          <DialogTitle>Add a section</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </PinnedDialogHeader>
        <fetcher.Form method="post" action={action} className="flex flex-1 flex-col">
          <input type="hidden" name="intent" value="add-section" />
          <PinnedDialogBody>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-section-title">Section name</Label>
              <Input
                id="new-section-title"
                name="title"
                required
                autoFocus
                maxLength={MAX_SECTION_TITLE}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Certifications"
                aria-invalid={error ? true : undefined}
              />
            </div>
            {suggestions.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-muted-foreground">Or pick one:</p>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((s) => (
                    <Button
                      key={s}
                      type="button"
                      variant={title === s ? "secondary" : "outline"}
                      size="sm"
                      aria-pressed={title === s}
                      onClick={() => setTitle(s)}
                    >
                      {s}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </PinnedDialogBody>
          <PinnedDialogFooter
            notice={
              error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {title.trim().toLowerCase() === "projects" && projectsRemoved
                    ? "Brings back your Projects section."
                    : afterAdd}
                </p>
              )
            }
          >
            <DialogClose render={<Button type="button" variant="ghost" />}>Cancel</DialogClose>
            <Button type="submit" disabled={saving || !title.trim()}>
              {saving ? "Adding…" : "Add section"}
            </Button>
          </PinnedDialogFooter>
        </fetcher.Form>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}
