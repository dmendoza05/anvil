import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"
import type { Education } from "~/lib/db/profile.server"

/** One school: the degree, where, and when you graduated. */
export function SchoolCard({ school, index, count }: { school: Education; index: number; count: number }) {
  const name = school.degree ? `${school.degree}, ${school.institution}` : school.institution
  return (
    <EntryCard
      index={index}
      count={count}
      name={name}
      removeText="Delete school"
      removeDescription={`This removes ${name} from your master resume. Resumes you already tailored keep their own copy.`}
      header={
        <>
          <span className="block font-medium">
            {school.degree ? (
              <>
                {school.degree} <span className="font-normal text-muted-foreground">at</span> {school.institution}
              </>
            ) : (
              school.institution
            )}
          </span>
          {(school.location || school.date) && (
            <span className="block text-sm text-muted-foreground">
              {[school.location, school.date].filter(Boolean).join(" · ")}
            </span>
          )}
        </>
      }
      editor={(onDone) => <SchoolForm index={index} school={school} onDone={onDone} />}
    />
  )
}

export function SchoolForm({ index, school, onDone }: { index: EntryIndex; school?: Education; onDone: () => void }) {
  return (
    <EntryForm index={index} onDone={onDone} submitText={index === "new" ? "Add school" : "Save"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="School">
          {(id) => <Input id={id} name="institution" required maxLength={200} defaultValue={school?.institution} autoFocus />}
        </Field>
        <Field label="Degree">
          {(id) => <Input id={id} name="degree" maxLength={200} defaultValue={school?.degree} placeholder="B.S. in Computer Science" />}
        </Field>
        <Field label="Location">
          {(id) => <Input id={id} name="location" maxLength={200} defaultValue={school?.location} placeholder="Austin, TX" />}
        </Field>
        <Field label="Graduated" hint="Only the graduation date, e.g. May 2015.">
          {(id) => <Input id={id} name="date" maxLength={100} defaultValue={school?.date} placeholder="May 2015" />}
        </Field>
      </div>
    </EntryForm>
  )
}
