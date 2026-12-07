import { data } from "react-router"
import type { Route } from "./+types/route"

import { AddEntry, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { HiddenBadge } from "~/components/resume-section/section-visibility"
import { getCustomSection, getProfile } from "~/lib/db/index.server"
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

  return (
    <SectionPage
      title={section.title}
      description="A section of your own, printed on your resume after Projects. Each entry has a title, and can have a subtitle (the issuer or organization), a date and a one-line description. With no entries, the section is left off your resume."
      meta={
        (entries.length > 0 || section.hidden) && (
          <span className="flex items-center gap-2">
            {section.hidden && <HiddenBadge />}
            {entries.length > 0 && count(entries.length, "entry", "entries")}
          </span>
        )
      }
      actions={
        <SectionActions key={section.title} title={section.title} entries={entries.length} hidden={Boolean(section.hidden)} />
      }
      hasProfile={hasProfile}
      fullWidth
    >
      {entries.length === 0 && (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">No entries yet. Add the first one.</p>
      )}
      {entries.map((entry, i) => (
        <CustomEntryCard key={keys[i]} entry={entry} index={i} count={entries.length} section={section.title} />
      ))}
      <AddEntry label="Add entry" editor={(onDone) => <CustomEntryForm index="new" onDone={onDone} />} />
    </SectionPage>
  )
}
