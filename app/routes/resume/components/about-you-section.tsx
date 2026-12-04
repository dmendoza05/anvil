import { useCallback, useState } from "react"
import { IconPencil } from "@tabler/icons-react"

import { AboutYouForm, AboutYouSummary } from "~/components/about-you-form"
import { Button } from "~/components/ui/button"
import type { AboutYou } from "~/lib/cover-letter"
import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"

/**
 * About you on the Master Resume page: the answers every cover letter reuses.
 * They never print on the resume, which the section says.
 */
export function AboutYouSection({ about }: { about: AboutYou | null }) {
  const [editing, setEditing] = useState(false)
  const done = useCallback(() => setEditing(false), [])

  return (
    <CollapsibleSection
      id="about-you"
      title="About you"
      meta="For cover letters"
      actions={
        !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <IconPencil />
            {about ? "Edit" : "Add"}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Your voice, why you're looking and a story your resume can't tell. Every cover letter uses them; they never
          appear on your resume.
        </p>
        {editing ? (
          <AboutYouForm initial={about} action="/resume" onDone={done} />
        ) : about ? (
          <AboutYouSummary about={about} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Nothing here yet. Add it now, or the first time you write a cover letter.
          </p>
        )}
      </div>
    </CollapsibleSection>
  )
}
