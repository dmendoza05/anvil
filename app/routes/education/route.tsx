import type { Route } from "./+types/route"

import { AddEntry, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { getProfile } from "~/lib/db/index.server"
import { sectionAction } from "~/lib/resume-section-action.server"
import { SchoolCard, SchoolForm } from "./components/school-card"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Education · Anvil" }]
}

export function loader() {
  const profile = getProfile()
  return { hasProfile: profile !== null, schools: profile?.education ?? [] }
}

export async function action({ request }: Route.ActionArgs) {
  return sectionAction("education", request)
}

export default function EducationPage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, schools } = loaderData
  const keys = entryKeys(schools)

  return (
    <SectionPage
      title="Education"
      description="Degrees and schools on your master resume, most recent first."
      meta={schools.length > 0 && count(schools.length, "school")}
      hasProfile={hasProfile}
      fullWidth
    >
      {schools.length === 0 && (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">No schools yet.</p>
      )}
      {schools.map((school, i) => (
        <SchoolCard key={keys[i]} school={school} index={i} count={schools.length} />
      ))}
      <AddEntry label="Add school" editor={(onDone) => <SchoolForm index="new" onDone={onDone} />} />
    </SectionPage>
  )
}
