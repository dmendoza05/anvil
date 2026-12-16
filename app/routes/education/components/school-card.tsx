import { CustomFieldsInput } from "~/components/custom-fields"
import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"
import type { Education } from "~/lib/db/profile.server"
import { educationDetails } from "~/lib/education"

/** One school: the degree, where, and when you graduated. */
export function SchoolCard({ school, index, count }: { school: Education; index: number; count: number }) {
  const name = school.degree ? `${school.degree}, ${school.institution}` : school.institution
  return (
    <EntryCard
      index={index}
      count={count}
      name={name}
      removeText="Delete school"
      removeDescription={`This removes ${name} from your resume. Resumes you already tailored keep their own copy.`}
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
          {educationDetails(school).map((line) => (
            <span key={line} className="block text-sm text-muted-foreground">
              {line}
            </span>
          ))}
          {school.customFields?.map((f, i) => (
            <span key={i} className="block text-sm wrap-anywhere text-muted-foreground">
              <span className="font-semibold">{f.label}:</span> {f.value}
            </span>
          ))}
        </>
      }
      editor={(onDone) => <SchoolForm index={index} school={school} onDone={onDone} />}
    />
  )
}

export function SchoolForm({
  index,
  school,
  first,
  onDone,
}: {
  index: EntryIndex
  school?: Education
  /** A new school goes at the top of the list. */
  first?: boolean
  onDone: () => void
}) {
  return (
    <EntryForm index={index} first={first} onDone={onDone} submitText={index === "new" ? "Add school" : "Save"}>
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
        <Field label="Graduated" hint='Only the graduation date, e.g. May 2015, or "Expected May 2027".'>
          {(id) => <Input id={id} name="date" maxLength={100} defaultValue={school?.date} placeholder="May 2015" />}
        </Field>
        <Field label="Minor">
          {(id) => <Input id={id} name="minor" maxLength={200} defaultValue={school?.minor} placeholder="Mathematics" />}
        </Field>
        <Field label="GPA">
          {(id) => <Input id={id} name="gpa" maxLength={20} defaultValue={school?.gpa} placeholder="3.8/4.0" />}
        </Field>
        <Field label="Honors" className="sm:col-span-2">
          {(id) => <Input id={id} name="honors" maxLength={200} defaultValue={school?.honors} placeholder="Magna cum laude, Dean's List" />}
        </Field>
        <Field label="Relevant coursework" hint="Separated by commas." className="sm:col-span-2">
          {(id) => (
            <Input
              id={id}
              name="coursework"
              maxLength={1000}
              defaultValue={school?.coursework?.join(", ")}
              placeholder="Data Structures, Algorithms, Databases"
            />
          )}
        </Field>
      </div>
      <CustomFieldsInput defaultValue={school?.customFields} placeholder={{ label: "Thesis", value: "Faster graph queries on GPUs" }} />
    </EntryForm>
  )
}
