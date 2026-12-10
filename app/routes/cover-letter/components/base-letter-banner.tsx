import { IconBulb } from "@tabler/icons-react"

import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { storyText, type BaseLetter } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"

/** Leaves room in a one-page letter (400 words) for what's written per job. */
const BASE_WORDS = 300

/** What would make the base letter stronger, like the Resume page's check banner. */
export function BaseLetterBanner({ base, companies }: { base: BaseLetter; companies: string[] }) {
  const t = useT()
  const stories = base.stories.map(storyText)
  const count = (text: string) => text.split(/\s+/).filter(Boolean).length
  // A letter uses up to two stories.
  const [longest = 0, next = 0] = stories.map(count).sort((a, b) => b - a)
  const words = longest + next
  const all = base.stories.flatMap((s) => [s.did, s.result ?? ""]).join("\n").toLowerCase()
  const named = companies.filter((c) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(all),
  )

  const findings = [
    stories.length === 0 && t("coverLetter.base.check.story"),
    stories.length > 0 && stories.length < 3 && t("coverLetter.base.check.few"),
    words > BASE_WORDS && t("coverLetter.base.check.long", { words }),
    ...named.map((company) => t("coverLetter.base.check.company", { company })),
  ].filter((f): f is string => Boolean(f))

  if (findings.length === 0) return null
  return (
    <Alert role="status" className="border-sky-500/40 bg-sky-500/5">
      <IconBulb className="text-sky-600 dark:text-sky-500" />
      <AlertTitle>{t("coverLetter.base.check.title")}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc ps-4">
          {findings.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
