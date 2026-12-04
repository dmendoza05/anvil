import { agentName, AskClaudeButton, useCanRunAgent } from "~/components/claude-run"
import { PROVIDERS } from "~/lib/agents/providers"

const command = (
  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">/mcp__anvil__import_resume</code>
)

/**
 * How Claude Code can turn imported resume text into the profile: a button when
 * Anvil is open on this computer with Claude Code installed, the command otherwise.
 */
export function ClaudeImportHint() {
  if (useCanRunAgent()) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted-foreground">
          Let an AI agent fill in everything from it. It only uses Anvil's tools and saves to your profile.
        </p>
        <AskClaudeButton
          task="import"
          label={(name) => `Fill in with ${name}`}
          confirm={(agent) =>
            agent === "claude"
              ? undefined
              : {
                  title: agent === "ollama" ? "Fill in with Ollama on this computer?" : `Send your resume to ${agentName(agent)}?`,
                  action: `Fill in with ${agentName(agent)}`,
                  description: (
                    <p>
                      {agent === "ollama"
                        ? "Anvil gives the resume you uploaded and your current profile to the model you picked in Ollama. Nothing leaves this computer."
                        : `Anvil sends the resume you uploaded and your current profile to the model you picked, through ${agentName(agent)}.`}{" "}
                      It saves what it reads to your profile. {PROVIDERS[agent].billing}.
                    </p>
                  ),
                }
          }
        />
      </div>
    )
  }
  return (
    <p className="text-sm text-muted-foreground">
      Let Claude Code fill in everything: run {command} in Claude Code from this project, then refresh.
    </p>
  )
}
