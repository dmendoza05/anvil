import { useState } from "react"
import { IconCheck, IconChevronDown, IconCopy } from "@tabler/icons-react"

import { agentName, AskClaudeButton, useCanRunAgent } from "~/components/claude-run"
import { PROVIDERS } from "~/lib/agents/providers"
import { JobMatchBadge } from "~/routes/applications/components/job-match"
import { Button } from "~/components/ui/button"
import type { JobMatch } from "~/lib/job-match"

/** How well the resume matches the posting, and which of its keywords are missing. Updates as you type. */
export function KeywordMatchCard({
  match,
  masterScore,
  saved,
}: {
  match: JobMatch | null
  masterScore: number | null
  saved: boolean
}) {
  const skillsOnly = match?.matched.filter((k) => k.skillsOnly) ?? []
  const [missingOpen, setMissingOpen] = useState(true)
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Keyword match</h2>
        {match && <JobMatchBadge match={match} />}
      </div>
      {match ? (
        <>
          {masterScore !== null && match.score !== masterScore && (
            <p className="text-muted-foreground tabular-nums">
              {match.score > masterScore ? "Up" : "Down"} from {masterScore}% on your master resume
            </p>
          )}
          <hr className="border-border" />
          {match.missing.length > 0 ? (
            <div>
              <button
                type="button"
                aria-expanded={missingOpen}
                aria-controls="missing-keywords"
                onClick={() => setMissingOpen((o) => !o)}
                className="flex w-full items-center justify-between gap-2 text-left font-medium hover:text-foreground/80"
              >
                Missing from this resume
                <IconChevronDown
                  className={`size-4 shrink-0 text-muted-foreground transition-transform ${missingOpen ? "rotate-180" : ""}`}
                />
              </button>
              <div id="missing-keywords" hidden={!missingOpen} className="mt-1.5">
                <ul className="flex flex-wrap gap-1.5">
                  {match.missing.map((k) => (
                    <li key={k.term} className="rounded-md border border-dashed px-2 py-0.5 text-xs">
                      {k.term}
                      {k.importance === "preferred" && <span className="text-muted-foreground"> · nice to have</span>}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  Add one only where it's true: in a bullet that shows where you used it, or in your skills if you have
                  it. Recruiters ask about everything on your resume.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">This resume names every keyword Anvil found in the posting.</p>
          )}
          {skillsOnly.length > 0 && (
            <p className="text-muted-foreground">
              Only in your skills: {skillsOnly.map((k) => k.term).join(", ")}. Mention them in a bullet where you
              used them.
            </p>
          )}
        </>
      ) : (
        <p className="text-muted-foreground">
          No score: the job description doesn't name skills Anvil recognizes.
        </p>
      )}
      {!saved && (
        <p className="text-xs text-muted-foreground">
          This draft is your master resume with the skills, bullets and projects the posting asks for moved to the
          top. Nothing was added or reworded.
        </p>
      )}
    </section>
  )
}

/**
 * Lets Claude Code tailor this application: a button when Anvil is open on this
 * computer with Claude Code installed, otherwise the command with a copy button.
 */
export function ClaudeCodeTailor({ applicationId, activeJobId }: { applicationId: number; activeJobId: string | null }) {
  const command = `/mcp__anvil__tailor_resume ${applicationId}`
  const [copied, setCopied] = useState(false)

  if (useCanRunAgent()) {
    return (
      <DrawerCard id="tailor-with-ai" title="Let AI tailor it" className="items-start">
        <p className="text-muted-foreground">
          The agent rewrites bullets in the posting's terms, using only facts from your profile. Where it needs a number
          you haven't given, it leaves it out and tells you.
        </p>
        <AskClaudeButton
          task="tailor"
          applicationId={applicationId}
          activeJobId={activeJobId}
          label={(name) => `Tailor with ${name}`}
          confirm={(agent) =>
            agent === "claude"
              ? {
                  title: "Run Claude Code on this computer?",
                  action: "Tailor with Claude",
                  description: (
                    <div className="flex flex-col gap-2">
                      <p>
                        Anvil starts Claude Code in the background. It reads your master resume and this job
                        description, then saves a tailored copy to this application only. Your master resume, skills
                        included, stays as it is.
                      </p>
                      <p>
                        It uses your Claude account's usage and takes a few minutes. Unsaved edits on this page are
                        replaced when it saves.
                      </p>
                    </div>
                  ),
                }
              : {
                  title: agent === "ollama" ? "Tailor with Ollama on this computer?" : `Send your resume to ${agentName(agent)}?`,
                  action: `Tailor with ${agentName(agent)}`,
                  description: (
                    <div className="flex flex-col gap-2">
                      <p>
                        {agent === "ollama"
                          ? "Anvil gives your master resume and this job description to the model you picked in Ollama. Nothing leaves this computer."
                          : `Anvil sends your master resume and this job description to the model you picked, through ${agentName(agent)}.`}{" "}
                        It saves a tailored copy to this application only. Your master resume, skills included, stays as
                        it is.
                      </p>
                      <p>
                        {PROVIDERS[agent].billing}. Unsaved edits on this page are replaced when it saves.
                      </p>
                    </div>
                  ),
                }
          }
        />
        <p className="text-xs text-muted-foreground">
          Unsaved edits on this page are replaced when the agent saves. To answer Claude's questions as it works, run{" "}
          <code className="font-mono">{command}</code> in Claude Code instead.
        </p>
      </DrawerCard>
    )
  }

  return (
    <DrawerCard id="tailor-with-claude-code" title="Let Claude Code tailor it">
      <p className="text-muted-foreground">
        Claude rewrites bullets in the posting's terms, using only facts from your profile, and asks you for any
        numbers it needs. Run this in Claude Code from the Anvil folder, then refresh this page.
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
      <p className="text-xs text-muted-foreground">Unsaved edits on this page are replaced when Claude saves.</p>
    </DrawerCard>
  )
}

/** A card whose title is a toggle, with a chevron at its right edge, that shows or hides the rest. */
function DrawerCard({
  id,
  title,
  className = "",
  children,
}: {
  id: string
  title: string
  /** Classes for the collapsible body. */
  className?: string
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(true)
  return (
    <section className="rounded-xl border p-4 text-sm">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 text-left font-semibold hover:text-foreground/80"
        >
          {title}
          <IconChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h2>
      <div id={id} hidden={!open} className={`mt-2 flex flex-col gap-2 ${className}`}>
        {children}
      </div>
    </section>
  )
}
