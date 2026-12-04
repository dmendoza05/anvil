import { Link } from "react-router"

import { ClaudeText } from "~/components/claude-text"
import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"

/** The master resume's summary. Hovering or tapping it suggests rewriting it with Claude. */
export function SummarySection({ summary }: { summary: string | null | undefined }) {
  return (
    <CollapsibleSection id="summary" title="Summary">
      {summary ? (
        <ClaudeText text={summary} what="the summary on my master resume" render={<p className="leading-relaxed" />} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing here yet.{" "}
          <Link to="/resume/edit#basics" className="underline underline-offset-4">
            Add a summary
          </Link>
        </p>
      )}
    </CollapsibleSection>
  )
}
