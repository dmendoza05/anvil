import type { Route } from "./+types/route"

import { AddEntry, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { getProfile } from "~/lib/db/index.server"
import { sectionAction } from "~/lib/resume-section-action.server"
import { LanguageCard, LanguageForm } from "./components/language-card"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Languages · Anvil" }]
}

export function loader() {
  const profile = getProfile()
  return { hasProfile: profile !== null, languages: profile?.languages ?? [] }
}

export async function action({ request }: Route.ActionArgs) {
  return sectionAction("languages", request)
}

export default function LanguagesPage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, languages } = loaderData
  const keys = entryKeys(languages)

  return (
    <SectionPage
      title="Languages"
      description='The languages you speak, with how well: "Spanish (Native)", "French (Conversational)". Order them as you want them listed.'
      meta={languages.length > 0 && count(languages.length, "language")}
      hasProfile={hasProfile}
      fullWidth
    >
      {languages.length === 0 && (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">No languages yet.</p>
      )}
      {languages.map((language, i) => (
        <LanguageCard key={keys[i]} language={language} index={i} count={languages.length} />
      ))}
      <AddEntry label="Add language" editor={(onDone) => <LanguageForm index="new" onDone={onDone} />} />
    </SectionPage>
  )
}
