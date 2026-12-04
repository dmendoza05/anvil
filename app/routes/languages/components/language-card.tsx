import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"

/** One spoken language and how well: "Spanish (Native)". */
export function LanguageCard({ language, index, count }: { language: string; index: number; count: number }) {
  return (
    <EntryCard
      index={index}
      count={count}
      name={language}
      removeText="Delete language"
      removeDescription={`This removes ${language} from your master resume. Resumes you already tailored keep their own copy.`}
      header={<span className="block font-medium break-words">{language}</span>}
      editor={(onDone) => <LanguageForm index={index} language={language} onDone={onDone} />}
    />
  )
}

export function LanguageForm({ index, language, onDone }: { index: EntryIndex; language?: string; onDone: () => void }) {
  return (
    <EntryForm index={index} onDone={onDone} submitText={index === "new" ? "Add language" : "Save"}>
      <Field label="Language" hint="With how well you speak it.">
        {(id) => (
          <Input
            id={id}
            name="language"
            required
            maxLength={200}
            defaultValue={language}
            placeholder="Spanish (Native)"
            autoFocus
            className="sm:max-w-sm"
          />
        )}
      </Field>
    </EntryForm>
  )
}
