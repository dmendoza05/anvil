import { useState } from "react"
import type { Route } from "./+types/route"

import { AddEntryButton, AddEntryEditor, entryKeys } from "~/components/resume-section/entry-card"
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
  // Where the new-school form is open: under the heading (from the heading's button or the empty
  // state) or at the end of the list. One at a time; the add buttons hide while it's open.
  const [adding, setAdding] = useState<"top" | "bottom" | null>(null)
  const editor = (
    <AddEntryEditor>
      <SchoolForm index="new" first={adding === "top"} onDone={() => setAdding(null)} />
    </AddEntryEditor>
  )

  return (
    <SectionPage
      title="Education"
      description="Degrees and schools on your resume, most recent first."
      meta={schools.length > 0 && count(schools.length, "school")}
      actions={schools.length > 0 && !adding && <AddEntryButton label="Add school" onClick={() => setAdding("top")} />}
      hasProfile={hasProfile}
      fullWidth
    >
      {schools.length === 0 && !adding && (
        <section className="flex flex-col items-center gap-3 rounded-xl border p-10 text-center">
          <p className="text-sm text-muted-foreground">No schools yet.</p>
          <AddEntryButton label="Add school" onClick={() => setAdding("top")} />
        </section>
      )}
      {adding === "top" && editor}
      {schools.map((school, i) => (
        <SchoolCard key={keys[i]} school={school} index={i} count={schools.length} />
      ))}
      {/* Repeat the heading's button at the end only once the list is long enough to scroll past it. */}
      {adding === "bottom"
        ? editor
        : schools.length >= 2 &&
          !adding && (
            <div className="rounded-xl border border-dashed p-3">
              <AddEntryButton label="Add school" onClick={() => setAdding("bottom")} />
            </div>
          )}
    </SectionPage>
  )
}
