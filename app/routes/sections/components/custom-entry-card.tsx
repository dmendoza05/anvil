import { CustomFieldLines } from "~/components/custom-fields"
import { CustomEntryFields } from "~/components/resume-section/custom-entry-fields"
import { EntryCard, EntryForm, type EntryIndex } from "~/components/resume-section/entry-card"
import type { CustomEntry } from "~/lib/db/profile.server"
import { entryContext, fieldsOf, type OptionalEntryField } from "~/lib/custom-entry-fields"

/** One entry of a custom section: its name and the optional fields it has, then its one-line description. */
export function CustomEntryCard({
  entry,
  index,
  count,
  section,
}: {
  entry: CustomEntry
  index: number
  count: number
  /** The section's heading, for the delete confirmation. */
  section: string
}) {
  const context = entryContext(entry)
  return (
    <EntryCard
      index={index}
      count={count}
      name={entry.title}
      removeText="Delete entry"
      removeDescription={`This removes ${entry.title} from your ${section} section. Resumes you already tailored keep their own copy.`}
      header={
        <>
          <span className="block font-medium break-words">{entry.title}</span>
          {(context || entry.date) && (
            <span className="block text-sm text-muted-foreground">{[context, entry.date].filter(Boolean).join(" · ")}</span>
          )}
        </>
      }
      editor={(onDone) => <CustomEntryForm index={index} entry={entry} onDone={onDone} />}
    >
      {entry.description || entry.url || entry.technologies?.length || entry.customFields?.length ? (
        <div className="flex flex-col gap-1 text-sm">
          {entry.description && <p className="leading-relaxed">{entry.description}</p>}
          {entry.url && <p className="break-all text-muted-foreground">{entry.url}</p>}
          {entry.technologies?.length ? (
            <p className="text-xs text-muted-foreground italic">
              <span className="font-semibold">Technologies:</span> {entry.technologies.join(", ")}
            </p>
          ) : null}
          <CustomFieldLines fields={entry.customFields} />
        </div>
      ) : undefined}
    </EntryCard>
  )
}

/**
 * The form for an entry. Also used to add one (`index` "new"), starting with
 * `fields` (the optional fields the section's other entries use); `first`
 * puts a new one at the top.
 */
export function CustomEntryForm({
  index,
  entry,
  fields,
  first,
  onDone,
}: {
  index: EntryIndex
  entry?: CustomEntry
  fields?: OptionalEntryField[]
  first?: boolean
  onDone: () => void
}) {
  return (
    <EntryForm index={index} first={first} onDone={onDone} submitText={index === "new" ? "Add entry" : "Save"}>
      <CustomEntryFields entry={entry} initialFields={entry ? fieldsOf(entry) : (fields ?? [])} />
    </EntryForm>
  )
}
