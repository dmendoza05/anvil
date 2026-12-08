import { useState } from "react"
import { data } from "react-router"
import type { Route } from "./+types/route"

import { AddEntryButton, AddEntryEditor, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { HiddenBadge } from "~/components/resume-section/section-visibility"
import { getCustomSection, getProfile } from "~/lib/db/index.server"
import { fieldsForNewEntry } from "~/lib/custom-entry-fields"
import { customSectionAction } from "~/lib/resume-section-action.server"
import { CustomEntryCard, CustomEntryForm } from "./components/custom-entry-card"
import { SectionActions } from "./components/section-actions"

/** A section the user added to their resume (Certifications, Volunteering...): /sections/<id>. */
export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData?.section.title ?? "Section"} · Anvil` }]
}

export function loader({ params }: Route.LoaderArgs) {
  const profile = getProfile()
  const section = getCustomSection(profile, params.id)
  if (!section) throw data("Not found", { status: 404 })
  return { hasProfile: profile !== null, section }
}

export async function action({ params, request }: Route.ActionArgs) {
  return customSectionAction(params.id, request)
}

export default function CustomSectionPage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, section } = loaderData
  const { entries } = section
  const keys = entryKeys(entries)
  // Where the new-entry form is open: under the heading (from the heading's button or the empty
  // state, and the entry goes first) or at the end of the list. One at a time; the add buttons
  // hide while it's open.
  const [adding, setAdding] = useState<"top" | "bottom" | null>(null)
  const editor = (
    <AddEntryEditor>
      <CustomEntryForm
        index="new"
        fields={fieldsForNewEntry(entries)}
        first={adding === "top"}
        onDone={() => setAdding(null)}
      />
    </AddEntryEditor>
  )

  return (
    <SectionPage
      title={section.title}
      description="A section of your own, printed on your resume after Projects. Each entry has a name and a one-line description; add a subtitle, date, location, link or technologies from its Add field menu. With no entries, the section is left off your resume."
      meta={
        (entries.length > 0 || section.hidden) && (
          <span className="flex items-center gap-2">
            {section.hidden && <HiddenBadge />}
            {entries.length > 0 && count(entries.length, "entry", "entries")}
          </span>
        )
      }
      actions={
        <>
          {entries.length > 0 && !adding && <AddEntryButton label="Add entry" onClick={() => setAdding("top")} />}
          <SectionActions key={section.title} title={section.title} entries={entries.length} hidden={Boolean(section.hidden)} />
        </>
      }
      hasProfile={hasProfile}
      fullWidth
    >
      {entries.length === 0 && !adding && (
        <section className="flex flex-col items-center gap-3 rounded-xl border p-10 text-center">
          <p className="text-sm text-muted-foreground">No entries yet. With none, this section is left off your resume.</p>
          <AddEntryButton label="Add entry" onClick={() => setAdding("top")} />
        </section>
      )}
      {adding === "top" && editor}
      {entries.map((entry, i) => (
        <CustomEntryCard key={keys[i]} entry={entry} index={i} count={entries.length} section={section.title} />
      ))}
      {/* Repeat the heading's button at the end only once the list is long enough to scroll past it. */}
      {adding === "bottom"
        ? editor
        : entries.length >= 2 &&
          !adding && (
            <div className="rounded-xl border border-dashed p-3">
              <AddEntryButton label="Add entry" onClick={() => setAdding("bottom")} />
            </div>
          )}
    </SectionPage>
  )
}
