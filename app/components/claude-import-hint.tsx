import { AskClaudeButton, useCanRunClaude } from "~/components/claude-run"

const command = (
  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">/mcp__anvil__import_resume</code>
)

/**
 * How Claude Code can turn imported resume text into the profile: a button when
 * Anvil is open on this computer with Claude Code installed, the command otherwise.
 */
export function ClaudeImportHint() {
  if (useCanRunClaude()) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted-foreground">
          Let Claude Code fill in everything from it. It runs on this computer and only uses Anvil's tools.
        </p>
        <AskClaudeButton task="import">Fill in with Claude</AskClaudeButton>
      </div>
    )
  }
  return (
    <p className="text-sm text-muted-foreground">
      Let Claude Code fill in everything: run {command} in Claude Code from this project, then refresh.
    </p>
  )
}
