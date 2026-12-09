import { useCallback, useState } from "react"
import { IconPencil } from "@tabler/icons-react"

import { AboutYouForm, AboutYouSummary } from "~/components/about-you-form"
import { Button } from "~/components/ui/button"
import type { AboutYou } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"

/**
 * About you on the Cover letter page: the answers every cover letter reuses.
 * They never print on the resume, which the section says.
 */
export function AboutYouSection({ about }: { about: AboutYou | null }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const done = useCallback(() => setEditing(false), [])

  return (
    <section id="about-you" aria-labelledby="about-you-title" className="flex flex-col gap-4 rounded-xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="about-you-title" className="font-semibold">
          {t("aboutYou.title")}
        </h2>
        {!editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <IconPencil />
            {about ? t("aboutYou.section.edit") : t("aboutYou.section.add")}
          </Button>
        )}
      </div>
      {/* The form has an intro of its own. */}
      {!editing && <p className="text-sm text-muted-foreground">{t("aboutYou.section.intro")}</p>}
      {editing ? (
        <AboutYouForm initial={about} action="/cover-letter" onDone={done} />
      ) : about ? (
        <AboutYouSummary about={about} />
      ) : (
        <p className="text-sm text-muted-foreground">{t("aboutYou.section.empty")}</p>
      )}
    </section>
  )
}
