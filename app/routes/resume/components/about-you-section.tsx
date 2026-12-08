import { useCallback, useState } from "react"
import { IconPencil } from "@tabler/icons-react"

import { AboutYouForm, AboutYouSummary } from "~/components/about-you-form"
import { Button } from "~/components/ui/button"
import type { AboutYou } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"
import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"

/**
 * About you on the Master Resume page: the answers every cover letter reuses.
 * They never print on the resume, which the section says.
 */
export function AboutYouSection({ about }: { about: AboutYou | null }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const done = useCallback(() => setEditing(false), [])

  return (
    <CollapsibleSection
      id="about-you"
      title={t("aboutYou.title")}
      meta={t("aboutYou.section.meta")}
      actions={
        !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <IconPencil />
            {about ? t("aboutYou.section.edit") : t("aboutYou.section.add")}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {/* The form has an intro of its own. */}
        {!editing && <p className="text-sm text-muted-foreground">{t("aboutYou.section.intro")}</p>}
        {editing ? (
          <AboutYouForm initial={about} action="/resume" onDone={done} />
        ) : about ? (
          <AboutYouSummary about={about} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("aboutYou.section.empty")}</p>
        )}
      </div>
    </CollapsibleSection>
  )
}
