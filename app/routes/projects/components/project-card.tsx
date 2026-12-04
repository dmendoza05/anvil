import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { Input } from "~/components/ui/input"
import { Textarea } from "~/components/ui/textarea"
import type { Project } from "~/lib/db/profile.server"

/** One project: its name and link, what it is, and what it's built with. */
export function ProjectCard({ project, index, count }: { project: Project; index: number; count: number }) {
  return (
    <EntryCard
      index={index}
      count={count}
      name={project.name}
      removeText="Delete project"
      removeDescription={`This removes ${project.name} from your master resume. Resumes you already tailored keep their own copy.`}
      header={
        <>
          <span className="block font-medium break-words">{project.name}</span>
          {project.url && <span className="block text-sm break-all text-muted-foreground">{project.url}</span>}
        </>
      }
      editor={(onDone) => <ProjectForm index={index} project={project} onDone={onDone} />}
    >
      {(project.description || (project.technologies && project.technologies.length > 0)) ? (
        <>
          {project.description && <p className="text-sm leading-relaxed whitespace-pre-line">{project.description}</p>}
          {project.technologies && project.technologies.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground italic">
              <span className="font-semibold">Technologies:</span> {project.technologies.join(", ")}
            </p>
          )}
        </>
      ) : undefined}
    </EntryCard>
  )
}

export function ProjectForm({ index, project, onDone }: { index: EntryIndex; project?: Project; onDone: () => void }) {
  return (
    <EntryForm index={index} onDone={onDone} submitText={index === "new" ? "Add project" : "Save"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          {(id) => <Input id={id} name="name" required maxLength={200} defaultValue={project?.name} autoFocus />}
        </Field>
        <Field label="Link">
          {(id) => <Input id={id} name="url" maxLength={2000} defaultValue={project?.url} placeholder="github.com/you/project" />}
        </Field>
      </div>
      <Field label="Description">
        {(id) => (
          <Textarea
            id={id}
            name="description"
            rows={3}
            maxLength={2000}
            defaultValue={project?.description}
            placeholder="What it does, who uses it, and what you built."
            className="text-sm"
          />
        )}
      </Field>
      <Field label="Technologies" hint="Separated by commas.">
        {(id) => (
          <Input id={id} name="technologies" defaultValue={project?.technologies?.join(", ")} placeholder="TypeScript, React, SQLite" />
        )}
      </Field>
    </EntryForm>
  )
}
