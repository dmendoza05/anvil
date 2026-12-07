import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"
import type { CustomEntry } from "~/lib/db/profile.server"
import { MAX_PROJECT_DESCRIPTION } from "~/lib/resume-limits"

/** One entry of a custom section: its title, subtitle and date, then its one-line description. */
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
          {(entry.subtitle || entry.date) && (
            <span className="block text-sm text-muted-foreground">{[entry.subtitle, entry.date].filter(Boolean).join(" · ")}</span>
          )}
        </>
      }
      editor={(onDone) => <CustomEntryForm index={index} entry={entry} onDone={onDone} />}
    >
      {entry.description ? <p className="text-sm leading-relaxed">{entry.description}</p> : undefined}
    </EntryCard>
  )
}

/** The form for an entry. Also used to add one (`index` "new"). */
export function CustomEntryForm({ index, entry, onDone }: { index: EntryIndex; entry?: CustomEntry; onDone: () => void }) {
  return (
    <EntryForm index={index} onDone={onDone} submitText={index === "new" ? "Add entry" : "Save"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Title">
          {(id) => (
            <Input
              id={id}
              name="title"
              required
              maxLength={200}
              defaultValue={entry?.title}
              placeholder="AWS Certified Solutions Architect"
              autoFocus
            />
          )}
        </Field>
        <Field label="Subtitle" hint="The issuer, organization or your role. Optional.">
          {(id) => (
            <Input id={id} name="subtitle" maxLength={200} defaultValue={entry?.subtitle} placeholder="Amazon Web Services" />
          )}
        </Field>
        <Field label="Date" hint="Optional.">
          {(id) => <Input id={id} name="date" maxLength={100} defaultValue={entry?.date} placeholder="May 2024, or 2022 – 2024" />}
        </Field>
      </div>
      <Field label="Description" hint="One line. Optional.">
        {(id) => (
          <Input
            id={id}
            name="description"
            maxLength={MAX_PROJECT_DESCRIPTION}
            defaultValue={entry?.description}
            placeholder="What it is and why it matters for the jobs you want."
          />
        )}
      </Field>
    </EntryForm>
  )
}
