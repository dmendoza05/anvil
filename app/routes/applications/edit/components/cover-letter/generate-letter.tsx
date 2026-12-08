import { useState } from "react"
import { useFetcher } from "react-router"
import { IconCheck, IconCopy, IconFileText, IconLoader2 } from "@tabler/icons-react"

import { agentName, AskClaudeButton, useCanRunAgent, type AgentKind } from "~/components/claude-run"
import { PROVIDERS } from "~/lib/agents/providers"
import { Button } from "~/components/ui/button"
import { useT } from "~/lib/i18n"

import type { StepId, ThinPart } from "./steps"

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
  missingGaps,
  thin,
  onGoTo,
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
  /** The posting's required skills the resume doesn't show, while Gaps is skipped. */
  missingGaps: string[]
  /** Blank answers the letter will fill from the resume alone. */
  thin: ThinPart[]
  onGoTo: (step: StepId) => void
}) {
  const t = useT()
  const canRun = useCanRunAgent()
  const template = useFetcher<SaveResult>()
  const drafting = template.state !== "idle"
  const error = template.data?.intent === "cover-letter-template" ? template.data.error : null

  const draft = () => {
    if (hasLetter && !confirm(t("coverLetter.write.replaceConfirm"))) return
    template.submit(
      { intent: "cover-letter-template", answers: answersJson },
      { method: "post", action: applicationPath },
    )
  }

  const replaces = hasLetter ? ` ${t("coverLetter.write.replaces")}` : ""
  const confirmFor = (agent: AgentKind) =>
    agent === "claude"
      ? {
          title: t("coverLetter.write.claudeTitle"),
          action: t("coverLetter.write.with", { name: "Claude" }),
          description: (
            <div className="flex flex-col gap-2">
              <p>
                {t("coverLetter.write.claudeBody")}
                {replaces}
              </p>
              <p>{t("coverLetter.write.claudeUsage")}</p>
            </div>
          ),
        }
      : {
          title:
            agent === "ollama"
              ? t("coverLetter.write.ollamaTitle")
              : t("coverLetter.write.providerTitle", { name: agentName(agent) }),
          action: t("coverLetter.write.with", { name: agentName(agent) }),
          description: (
            <div className="flex flex-col gap-2">
              <p>
                {agent === "ollama"
                  ? t("coverLetter.write.ollamaBody")
                  : t("coverLetter.write.providerBody", { name: agentName(agent) })}{" "}
                {t("coverLetter.write.saves")}
                {replaces}
              </p>
              <p>{t("coverLetter.write.billing", { billing: PROVIDERS[agent].billing })}</p>
            </div>
          ),
        }

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
      <h3 className="font-medium">{t(hasLetter ? "coverLetter.write.titleAgain" : "coverLetter.write.title")}</h3>
      {!ready && <p className="text-destructive">{t("coverLetter.write.needs")}</p>}
      {ready && missingGaps.length > 0 && (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-500/10">
          <p>{t("coverLetter.write.gapsNotice")}</p>
          <ul className="list-disc ps-5 text-muted-foreground">
            {missingGaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <Button variant="outline" size="sm" onClick={() => onGoTo("extra")}>
            {t("coverLetter.write.addressGaps")}
          </Button>
        </div>
      )}
      {ready && thin.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-muted-foreground">{t("coverLetter.write.thinIntro")}</p>
          <ul className="flex flex-col gap-1 ps-1">
            {thin.map((part) => (
              <li key={part.id}>
                <button
                  type="button"
                  onClick={() => onGoTo(part.step)}
                  className="text-start font-medium text-primary underline-offset-4 hover:underline dark:text-emerald-400"
                >
                  {t(`coverLetter.write.thin.${part.id}`)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canRun ? (
        <>
          <p className="text-muted-foreground">{t("coverLetter.write.agentIntro")}</p>
          <AskClaudeButton
            task="cover-letter"
            applicationId={applicationId}
            activeJobId={activeJobId}
            disabled={!ready}
            beforeRun={saveAnswers}
            label={(name) => t(hasLetter ? "coverLetter.write.rewriteWith" : "coverLetter.write.with", { name })}
            confirm={confirmFor}
          />
          <button
            type="button"
            disabled={!ready || drafting}
            onClick={draft}
            className="self-start text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:pointer-events-none disabled:opacity-50"
          >
            {t(drafting ? "coverLetter.write.drafting" : "coverLetter.write.withoutAi")}
          </button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">{t("coverLetter.write.templateIntro")}</p>
          <Button className="self-start" disabled={!ready || drafting} onClick={draft}>
            {drafting ? <IconLoader2 className="animate-spin" /> : <IconFileText />}
            {t(hasLetter ? "coverLetter.write.draftAgain" : "coverLetter.write.draft")}
          </Button>
          <ClaudeCodeCommand applicationId={applicationId} />
        </>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {t("coverLetter.write.draftError", { error })}
        </p>
      )}
    </section>
  )
}

/** For Claude Code users when Anvil can't start it from here (say, opened from another computer). */
function ClaudeCodeCommand({ applicationId }: { applicationId: number }) {
  const t = useT()
  const command = `/mcp__anvil__write_cover_letter ${applicationId}`
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-col gap-1.5 border-t pt-3">
      <p className="text-xs text-muted-foreground">{t("coverLetter.write.claudeCommand")}</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1.5 font-mono text-xs">{command}</code>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={t(copied ? "coverLetter.write.copied" : "coverLetter.write.copyCommand")}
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
