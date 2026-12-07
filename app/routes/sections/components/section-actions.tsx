import { useEffect, useState } from "react"
import { useFetcher } from "react-router"
import { IconPencil } from "@tabler/icons-react"

import { DeleteSectionButton, HideSectionButton } from "~/components/resume-section/section-visibility"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { MAX_SECTION_TITLE } from "~/lib/resume-limits"
import type { SectionAction } from "~/lib/resume-section-action.server"

/**
 * A custom section's own buttons: Rename (its heading turns into a field
 * here; Enter saves, Escape cancels), Hide or Show (whether it prints on the
 * resume; with no entries, Remove), and Delete section, which asks first.
 * Once the section is gone, the page goes back to the Resume page.
 */
export function SectionActions({ title, entries, hidden }: { title: string; entries: number; hidden: boolean }) {
  const rename = useFetcher<SectionAction>()
  const [renaming, setRenaming] = useState(false)
  const saving = rename.state !== "idle"

  // Close once the new name is saved (the loader has it by then).
  useEffect(() => {
    if (rename.state === "idle" && rename.data?.ok) setRenaming(false)
  }, [rename.state, rename.data])

  return (
    <div className="flex flex-col items-end gap-1">
      {renaming ? (
        <rename.Form
          method="post"
          className="flex flex-wrap items-center gap-2"
          onKeyDown={(e) => {
            if (e.key === "Escape") setRenaming(false)
          }}
        >
          <input type="hidden" name="intent" value="rename" />
          <Input
            name="title"
            required
            autoFocus
            maxLength={MAX_SECTION_TITLE}
            defaultValue={title}
            aria-label="Section name"
            className="h-8 w-56"
          />
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setRenaming(false)}>
            Cancel
          </Button>
        </rename.Form>
      ) : (
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setRenaming(true)}>
            <IconPencil />
            Rename
          </Button>
          <HideSectionButton title={title} hidden={hidden} empty={entries === 0} />
          <DeleteSectionButton title={title} entries={entries} />
        </div>
      )}
      {rename.data?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {rename.data.error}
        </p>
      )}
    </div>
  )
}
