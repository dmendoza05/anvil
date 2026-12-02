/** Tells the user how Claude Code can turn imported resume text into their profile. */
export function ClaudeImportHint() {
  return (
    <p className="text-sm text-muted-foreground">
      Let Claude Code fill in everything: run{" "}
      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
        /mcp__anvil__import_resume
      </code>{" "}
      in Claude Code from this project, then refresh.
    </p>
  )
}
