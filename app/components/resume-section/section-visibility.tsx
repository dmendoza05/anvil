import { useState } from "react"
import { useFetcher } from "react-router"
import { IconEye, IconEyeOff, IconTrash } from "@tabler/icons-react"

import { ConfirmRemove } from "~/components/item-menu"
import { Button } from "~/components/ui/button"

/**
 * Hides a section from the resume, or shows it again. Its entries are kept
 * while it's hidden. A section with no entries has nothing to keep, so the
 * button removes it instead (it can be added back from "Add section").
 *
 * Posts intent=hide-section or show-section to `action` (the current page
 * when not given), with `fields` (the Resume page needs the section's key).
 */
export function HideSectionButton({
  title,
  hidden,
  empty,
  action,
  fields,
}: {
  /** The section's heading, for labels. */
  title: string
  hidden: boolean
  empty: boolean
  action?: string
  fields?: Record<string, string>
}) {
  const fetcher = useFetcher()
  // While it saves, show the state it's moving to.
  const pending = fetcher.formData?.get("intent")
  const shownHidden = pending ? pending === "hide-section" : hidden
  const busy = fetcher.state !== "idle"
  const submit = (intent: "hide-section" | "show-section") =>
    fetcher.submit({ intent, ...fields }, { method: "post", action })

  if (shownHidden) {
    return (
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => submit("show-section")}
        title={`Put ${title} back on your resume`}
        aria-label={`Show ${title} on your resume`}
      >
        <IconEye />
        Show
      </Button>
    )
  }
  if (empty) {
    return (
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => submit("hide-section")}
        title={`${title} has no entries, so this removes it. Add it back any time from "Add section".`}
        aria-label={`Remove the empty ${title} section`}
      >
        <IconTrash />
        Remove
      </Button>
    )
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={busy}
      onClick={() => submit("hide-section")}
      title={`Leave ${title} off your resume. Its entries are kept.`}
      aria-label={`Hide ${title} from your resume`}
    >
      <IconEyeOff />
      Hide
    </Button>
  )
}

/** A small "Hidden from resume" pill, next to a hidden section's heading. */
export function HiddenBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      <IconEyeOff className="size-3" />
      Hidden from resume
    </span>
  )
}

/**
 * Deletes a whole section from its page: every entry, and the section from the
 * Resume page and the sidebar. Asks first. Posts intent=delete-section; the
 * action goes back to the Resume page.
 */
export function DeleteSectionButton({ title, entries, noun = "entry", nouns = "entries" }: {
  title: string
  entries: number
  noun?: string
  nouns?: string
}) {
  const fetcher = useFetcher()
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirm(true)}>
        <IconTrash />
        Delete section
      </Button>
      <ConfirmRemove
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${title}?`}
        description={`This removes the ${title} section${entries > 0 ? ` and its ${entries} ${entries === 1 ? noun : nouns}` : ""} from your resume and the sidebar. To keep them but leave them off your resume, hide the section instead. Resumes you already tailored keep their own copy.`}
        confirmText="Delete section"
        onConfirm={() => fetcher.submit({ intent: "delete-section" }, { method: "post" })}
      />
    </>
  )
}
