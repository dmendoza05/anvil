import { useCallback, useState } from "react"
import { IconPencil, IconPlus } from "@tabler/icons-react"

import {
  ABOUT_YOU_PARTS,
  AboutYouForm,
  AboutYouPartSummary,
  partAnswered,
  type AboutYouPart,
} from "~/components/about-you-form"
import { CollapsibleSection } from "~/components/collapsible-section"
import { SectionFindings } from "~/components/section-findings"
import { Button } from "~/components/ui/button"
import { checkWritingSample } from "~/lib/about-you-checks"
import type { AboutYou } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"
import type { Finding } from "~/lib/resume-check"

const TITLES = { sample: "aboutYou.sample.title", voice: "aboutYou.voice.title", avoid: "aboutYou.avoid.title" } as const
const HINTS = { sample: "aboutYou.sample.hint", voice: "aboutYou.voice.hint", avoid: "aboutYou.avoid.hint" } as const

/**
 * About you on the Cover letter page: answers that only guide how the letter
 * is written. Each part is edited on its own, like the Achievements card, and
 * the writing sample is checked like the achievements are.
 */
export function AboutYouSection({ about }: { about: AboutYou | null }) {
  const t = useT()
  const [editing, setEditing] = useState<AboutYouPart | null>(null)
  const done = useCallback(() => setEditing(null), [])
  const findings: Finding[] = checkWritingSample(about).map((check) => ({
    rule: check.key,
    severity: "suggestion",
    where: `${t("aboutYou.title")} · ${t("aboutYou.sample.title")}`,
    message: check.key === "avoided" ? t("aboutYou.check.avoided", { word: check.word }) : t(`aboutYou.check.${check.key}`),
  }))

  return (
    <CollapsibleSection id="about-you" title={t("aboutYou.title")}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-muted-foreground">{t("aboutYou.section.intro")}</p>
        <SectionFindings findings={findings} grouped />
        {ABOUT_YOU_PARTS.map((part) => {
          const title = t(TITLES[part])
          const answered = partAnswered(about, part)
          return (
            <section key={part} aria-label={title} className="flex flex-col gap-2 border-t pt-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">{title}</h3>
                {editing === null && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={t(answered ? "aboutYou.section.editPart" : "aboutYou.section.addPart", { title })}
                    onClick={() => setEditing(part)}
                  >
                    {answered ? <IconPencil /> : <IconPlus />}
                    {t(answered ? "aboutYou.section.edit" : "aboutYou.section.add")}
                  </Button>
                )}
              </div>
              {editing === part ? (
                <AboutYouForm initial={about} action="/cover-letter" part={part} onDone={done} />
              ) : answered && about ? (
                <AboutYouPartSummary about={about} part={part} />
              ) : (
                <p className="text-sm text-muted-foreground">{t(HINTS[part])}</p>
              )}
            </section>
          )
        })}
      </div>
    </CollapsibleSection>
  )
}
