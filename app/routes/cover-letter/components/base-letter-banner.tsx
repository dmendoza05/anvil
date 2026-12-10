import { IconBulb } from "@tabler/icons-react"

import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { Button } from "~/components/ui/button"
import { COVER_LETTER_LIMITS, storyText, type BaseLetter } from "~/lib/cover-letter"
import { namedCompanies } from "~/lib/cover-letter-check"
import { useT } from "~/lib/i18n"

/** Which achievement form a finding opens: one achievement's (its place in the list), or a new one. */
export type StoryTarget = number | "new"

/**
 * What would make the base letter stronger, like the Resume page's check banner. Each finding is a
 * link to the achievement form that fixes it (`onOpen`).
 */
export function BaseLetterBanner({
  base,
  companies,
  onOpen,
}: {
  base: BaseLetter
  companies: string[]
  onOpen: (target: StoryTarget) => void
}) {
  const t = useT()
  const count = (text: string) => text.split(/\s+/).filter(Boolean).length
  // A letter uses up to two stories: the two longest decide whether it can run long.
  const byLength = base.stories.map((story, i) => ({ i, words: count(storyText(story)) })).sort((a, b) => b.words - a.words)
  const words = (byLength[0]?.words ?? 0) + (byLength[1]?.words ?? 0)
  const text = (story: BaseLetter["stories"][number]) => [story.did, story.result ?? ""].join("\n")
  const named = namedCompanies(base.stories.map(text).join("\n"), companies)

  const findings: { text: string; target: StoryTarget }[] = [
    ...(base.stories.length === 0 ? [{ text: t("coverLetter.base.check.story"), target: "new" as const }] : []),
    // A letter uses two, so one is the only count short of a full letter.
    ...(base.stories.length === 1 ? [{ text: t("coverLetter.base.check.second"), target: "new" as const }] : []),
    ...(words > COVER_LETTER_LIMITS.baseWords ? [{ text: t("coverLetter.base.check.long", { words }), target: byLength[0].i }] : []),
    ...named.map((company) => ({
      text: t("coverLetter.base.check.company", { company }),
      target: Math.max(0, base.stories.findIndex((story) => namedCompanies(text(story), [company]).length > 0)),
    })),
  ]

  if (findings.length === 0) return null
  return (
    <Alert role="status" className="border-sky-500/40 bg-sky-500/5">
      <IconBulb className="text-sky-600 dark:text-sky-500" />
      <AlertTitle>{t("coverLetter.base.check.title")}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc ps-4">
          {findings.map((f) => (
            <li key={f.text}>
              <Button
                variant="link"
                className="h-auto p-0 text-start font-normal whitespace-normal text-current"
                onClick={() => onOpen(f.target)}
              >
                {f.text}
              </Button>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
