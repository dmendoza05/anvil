import { useCallback, useState } from "react"
import { IconPencil } from "@tabler/icons-react"

import { AboutYouForm, AboutYouSummary } from "~/components/about-you-form"
import { CollapsibleSection } from "~/components/collapsible-section"
import { Button } from "~/components/ui/button"
import type { AboutYou } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"

/**
 * About you on the Cover letter page: answers that only guide how the letter
 * is written. Nothing here appears in the letter itself.
 */
export function AboutYouSection({ about }: { about: AboutYou | null }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const done = useCallback(() => setEditing(false), [])

  return (
    <CollapsibleSection
      id="about-you"
      title={t("aboutYou.title")}
      actions={
        !editing && (
          <Button
            variant="outline"
            size="sm"
            aria-label={t(about ? "coverLetter.base.editGuide" : "coverLetter.base.addGuide")}
            onClick={() => setEditing(true)}
          >
            <IconPencil />
            {about ? t("aboutYou.section.edit") : t("aboutYou.section.add")}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {/* The form has an intro of its own. */}
        {!editing && <p className="text-sm text-muted-foreground">{t("aboutYou.section.intro")}</p>}
        {editing ? (
          <AboutYouForm initial={about} action="/cover-letter" onDone={done} />
        ) : about ? (
          <AboutYouSummary about={about} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("aboutYou.section.empty")}</p>
        )}
      </div>
    </CollapsibleSection>
  )
}
