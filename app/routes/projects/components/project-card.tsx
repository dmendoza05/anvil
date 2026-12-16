import { useEffect, useRef, useState } from "react"
import { useFetcher, useRouteLoaderData } from "react-router"
import { IconPencil, IconSparkles } from "@tabler/icons-react"
import { openAgentChat, useAgentChatAvailable } from "~/components/app-shell/agent-chat"
import { CustomFieldLines, CustomFieldsInput } from "~/components/custom-fields"
import { EntryCard, EntryForm, Field, type EntryIndex } from "~/components/resume-section/entry-card"
import { SkillSuggestionsInput } from "~/components/skill-suggestions-input"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { writeProjectDescriptionPrompt } from "~/lib/agent-prompts"
import type { Project } from "~/lib/db/profile.server"
import { MAX_PROJECT_DESCRIPTION } from "~/lib/resume-limits"
import type { SectionAction } from "~/lib/resume-section-action.server"
import type { loader as rootLoader } from "~/root"

/**
 * One project: its name and link, then its one-line description (click to
 * edit it in place, or ask Claude to help with it) and what it's built with.
 * Edit opens the project's form.
 */
export function ProjectCard({
  project,
  index,
  count,
  skills,
}: {
  project: Project
  index: number
  count: number
  /** The user's skills, suggested for the project's technologies. */
  skills: string[]
}) {
  return (
    <EntryCard
      index={index}
      count={count}
      name={project.name}
      removeText="Delete project"
      removeDescription={`This removes ${project.name} from your resume. Resumes you already tailored keep their own copy.`}
      header={
        <>
          <span className="block font-medium break-words">{project.name}</span>
          {project.url && <span className="block text-sm break-all text-muted-foreground">{project.url}</span>}
        </>
      }
      editor={(onDone) => <ProjectForm index={index} project={project} skills={skills} onDone={onDone} />}
    >
      <DescriptionLine project={project} index={index} />
      {project.technologies && project.technologies.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground italic">
          <span className="font-semibold">Technologies:</span> {project.technologies.join(", ")}
        </p>
      )}
      <CustomFieldLines fields={project.customFields} className="mt-3" />
    </EntryCard>
  )
}

/**
 * The project's description as one line in a bordered row, like a bullet on
 * the Experience page: click it to edit it in place (Enter saves, Escape
 * cancels), or ask Claude to help write it. With none yet, the row is an
 * empty field to type one into.
 */
function DescriptionLine({ project, index }: { project: Project; index: number }) {
  const chat = useAgentChatAvailable()
  const allowEstimates = useRouteLoaderData<typeof rootLoader>("root")?.allowEstimates ?? false
  const fetcher = useFetcher<SectionAction>()
  const saved = project.description ?? ""
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(saved)
  // Set by Enter and Escape, which already saved or cancelled, so leaving the field doesn't do it again.
  const handled = useRef(false)
  const saving = fetcher.state !== "idle"
  // While a save is on its way, show what was sent.
  const shown = saving ? String(fetcher.formData?.get("description") ?? "").trim() : saved
  const failed = !saving && fetcher.data?.ok === false

  // Close once the save goes through (the loader has the new text by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) setEditing(false)
  }, [fetcher.state, fetcher.data])

  const open = () => {
    handled.current = false
    setText(saved)
    setEditing(true)
  }
  const cancel = () => {
    setText(saved)
    setEditing(false)
  }
  const save = () => {
    const description = text.trim()
    if (saving) return
    if (description === saved) return cancel()
    fetcher.submit({ intent: "edit-description", index: String(index), description }, { method: "post" })
  }
  const label = `${project.name}'s description`
  // A field while editing, and also when there's nothing to click on yet.
  const field = editing || (!shown && !saving)

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-1 rounded-lg border p-1.5">
        <div className="min-w-0 flex-1">
          {field ? (
            <Input
              value={editing ? text : ""}
              onChange={(e) => {
                if (!editing) open()
                handled.current = false
                setText(e.target.value)
              }}
              onFocus={(e) => {
                if (!editing) open()
                e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)
              }}
              onBlur={() => {
                if (editing && !handled.current) save()
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handled.current = true
                  save()
                }
                if (e.key === "Escape") {
                  handled.current = true
                  cancel()
                }
              }}
              autoFocus={editing}
              readOnly={saving}
              maxLength={MAX_PROJECT_DESCRIPTION}
              placeholder="Add a one-line description: what it is, who it's for, what you built."
              aria-label={label}
              aria-invalid={failed || undefined}
              className="h-8 w-full border-transparent bg-transparent px-1 shadow-none hover:border-input focus-visible:border-input"
            />
          ) : (
            <button
              type="button"
              onClick={open}
              aria-label={`Edit ${label}: ${shown}`}
              className="group/edit flex w-full items-start gap-1.5 rounded-md px-1 py-1 text-start text-sm leading-relaxed outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="min-w-0 flex-1 break-words">{shown}</span>
              <IconPencil className="mt-1 size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover/edit:opacity-100 group-focus-visible/edit:opacity-100" />
            </button>
          )}
        </div>
        {chat && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-primary"
            title="Ask AI to help write this description"
            aria-label={`Ask AI to help with ${label}`}
            onClick={() =>
              openAgentChat(
                writeProjectDescriptionPrompt(project.name, editing ? text.trim() : saved, project.technologies ?? [], allowEstimates),
              )
            }
          >
            <IconSparkles />
          </Button>
        )}
      </div>
      {failed && fetcher.data?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {fetcher.data.error}
        </p>
      )}
    </div>
  )
}

/** The form for a project: its details. Also used to add one (`index` "new"). */
export function ProjectForm({
  index,
  project,
  skills,
  onDone,
}: {
  index: EntryIndex
  project?: Project
  skills: string[]
  onDone: () => void
}) {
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
      <Field label="Description" hint="One line: what it is, who it's for, and what you built.">
        {(id) => (
          <Input
            id={id}
            name="description"
            maxLength={MAX_PROJECT_DESCRIPTION}
            defaultValue={project?.description}
            placeholder="A budgeting app for freelancers, built solo from design to launch."
          />
        )}
      </Field>
      <Field label="Technologies" hint="Separated by commas.">
        {(id) => (
          <SkillSuggestionsInput
            id={id}
            name="technologies"
            suggestions={skills}
            defaultValue={project?.technologies?.join(", ")}
            placeholder="TypeScript, React, SQLite"
          />
        )}
      </Field>
      <CustomFieldsInput defaultValue={project?.customFields} />
    </EntryForm>
  )
}
