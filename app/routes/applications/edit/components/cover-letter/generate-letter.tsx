import { useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck, IconCopy, IconFileText, IconLoader2 } from "@tabler/icons-react"

import { agentName, AskClaudeButton, useCanRunAgent, type AgentKind } from "~/components/claude-run"
import { PROVIDERS } from "~/lib/agents/providers"
import { Button } from "~/components/ui/button"

type SaveResult = { intent: string; error: string | null }

/**
 * The end of the review: write the letter with an AI agent (Claude Code or
 * an API provider, in the background), or draft it from the answers without AI.
 */
export function GenerateLetter({
  applicationId,
  applicationPath,
  answersJson,
  ready,
  hasLetter,
  activeJobId,
  saveAnswers,
}: {
  applicationId: number
  applicationPath: string
  /** The answers as the server takes them, sent with a template request. */
  answersJson: string
  /** The required answers are in. */
  ready: boolean
  hasLetter: boolean
  activeJobId: string | null
  /** Saves the answers before an agent reads them. */
  saveAnswers: () => Promise<unknown>
}) {
  const canRun = useCanRunAgent()
  const template = useFetcher<SaveResult>()
  const drafting = template.state !== "idle"
  const error = template.data?.intent === "cover-letter-template" ? template.data.error : null

  const draft = () => {
    if (hasLetter && !confirm("Replace your current cover letter with a new draft from your answers?")) return
    template.submit({ intent: "cover-letter-template", answers: answersJson }, { method: "post", action: applicationPath })
  }

  const replaces = hasLetter ? " It replaces your current letter." : ""
  const confirmFor = (agent: AgentKind) =>
    agent === "claude"
      ? {
          title: "Run Claude Code on this computer?",
          action: "Write with Claude",
          description: (
            <div className="flex flex-col gap-2">
              <p>
                Anvil starts Claude Code in the background. It reads your answers, your resume and this job description,
                writes the letter by the cover-letter skill and saves it to this application.{replaces}
              </p>
              <p>It uses your Claude account's usage and takes a minute or two.</p>
            </div>
          ),
        }
      : {
          title: agent === "ollama" ? "Write with Ollama on this computer?" : `Send your answers to ${agentName(agent)}?`,
          action: `Write with ${agentName(agent)}`,
          description: (
            <div className="flex flex-col gap-2">
              <p>
                {agent === "ollama"
                  ? "Anvil gives your answers (About you included), your resume and this job description to the model you picked in Ollama. Nothing leaves this computer."
                  : `Anvil sends your answers (About you included), your resume and this job description to the model you picked, through ${agentName(agent)}.`}{" "}
                It saves the letter it writes to this application.{replaces}
              </p>
              <p>{PROVIDERS[agent].billing}. It takes a minute or two.</p>
            </div>
          ),
        }

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
      <h3 className="font-medium">{hasLetter ? "Write it again" : "Write the letter"}</h3>
      {!ready && <p className="text-destructive">Answer “Why this company” first: the letter needs it.</p>}

      {canRun ? (
        <>
          <p className="text-muted-foreground">
            The writer follows the cover-letter skill: 250–400 words, a hook instead of “I am writing to apply”, your
            strongest match with a result, the gaps you picked, and a clear next step. It uses only your answers and your
            resume, and writes two other openings to choose from.
          </p>
          <AskClaudeButton
            task="cover-letter"
            applicationId={applicationId}
            activeJobId={activeJobId}
            disabled={!ready}
            beforeRun={saveAnswers}
            label={(name) => (hasLetter ? `Rewrite with ${name}` : `Write with ${name}`)}
            confirm={confirmFor}
          />
          <button
            type="button"
            disabled={!ready || drafting}
            onClick={draft}
            className="self-start text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:pointer-events-none disabled:opacity-50"
          >
            {drafting ? "Drafting…" : "Or draft it from my answers, without AI"}
          </button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">
            Anvil fills your answers and resume into the cover-letter skill's structure. Parts only you can write are
            left in [brackets] for you to finish in the next step.
          </p>
          <Button className="self-start" disabled={!ready || drafting} onClick={draft}>
            {drafting ? <IconLoader2 className="animate-spin" /> : <IconFileText />}
            {hasLetter ? "Draft it again" : "Draft my letter"}
          </Button>
          <ClaudeCodeCommand applicationId={applicationId} />
        </>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          Couldn't draft the letter: {error}
        </p>
      )}
    </section>
  )
}

/** For Claude Code users when Anvil can't start it from here (say, opened from another computer). */
function ClaudeCodeCommand({ applicationId }: { applicationId: number }) {
  const command = `/mcp__anvil__write_cover_letter ${applicationId}`
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-col gap-1.5 border-t pt-3">
      <p className="text-xs text-muted-foreground">
        Have Claude Code? Run this from the Anvil folder to have Claude write it, then refresh this page:
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1.5 font-mono text-xs">{command}</code>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={copied ? "Copied" : "Copy command"}
          onClick={async () => {
            await navigator.clipboard.writeText(command)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
        >
          {copied ? <IconCheck /> : <IconCopy />}
        </Button>
      </div>
    </div>
  )
}
