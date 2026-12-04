import { useEffect, useState } from "react"
import { useFetcher } from "react-router"
import { IconPencil } from "@tabler/icons-react"

import { ClaudeText } from "~/components/claude-text"
import { Field } from "~/components/resume-section/entry-card"
import { Button } from "~/components/ui/button"
import { Textarea } from "~/components/ui/textarea"
import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"

/**
 * The master resume's summary, edited in place. Hovering or tapping it
 * suggests rewriting it with Claude.
 */
export function SummarySection({ summary }: { summary: string | null | undefined }) {
  const [editing, setEditing] = useState(false)

  return (
    <CollapsibleSection
      id="summary"
      title="Summary"
      actions={
        !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <IconPencil />
            {summary ? "Edit" : "Add"}
          </Button>
        )
      }
    >
      {editing ? (
        <SummaryForm summary={summary ?? ""} onDone={() => setEditing(false)} />
      ) : summary ? (
        <ClaudeText text={summary} what="the summary on my master resume" render={<p className="leading-relaxed" />} />
      ) : (
        <p className="text-sm text-muted-foreground">Nothing here yet.</p>
      )}
    </CollapsibleSection>
  )
}

function SummaryForm({ summary, onDone }: { summary: string; onDone: () => void }) {
  const fetcher = useFetcher<{ intent: string; error: string | null }>()
  const saving = fetcher.state !== "idle"

  // Close when the save goes through (the loader has the new summary by then).
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.intent === "summary" && fetcher.data.error === null) onDone()
  }, [fetcher.state, fetcher.data, onDone])

  return (
    <fetcher.Form
      method="post"
      action="/resume"
      className="flex flex-col gap-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone()
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit()
      }}
    >
      <input type="hidden" name="intent" value="summary" />
      <Field label="Summary" hint="2–4 sentences about what you do best. Leave it empty to leave it off your resume.">
        {(id) => <Textarea id={id} name="summary" rows={5} maxLength={5000} defaultValue={summary} autoFocus />}
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onDone}>
          Cancel
        </Button>
        {fetcher.data?.intent === "summary" && fetcher.data.error && (
          <p role="alert" className="text-sm text-destructive">
            {fetcher.data.error}
          </p>
        )}
      </div>
    </fetcher.Form>
  )
}
