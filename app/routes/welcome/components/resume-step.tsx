import { Form, Link, useNavigation } from "react-router"
import { IconArrowLeft, IconFileUpload, IconPencil, IconSparkles, IconWorld } from "@tabler/icons-react"

import { AgentPicker, agentName, useAgentChoice, useCanRunAgent } from "~/components/claude-run"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { PROVIDERS } from "~/lib/agents/providers"
import { ACCEPTED_FILE_TYPES } from "~/lib/import/limits"
import type { Intent } from "../route"
import { ErrorText } from "./error-text"

/**
 * Onboarding step 2: where the resume comes from. Uploading a file and
 * importing a link always hand the text to an AI agent, which builds the
 * resume in the background; typing it in doesn't use AI.
 */
export function ResumeStep({
  error,
  errorFor,
}: {
  error: string | null
  errorFor: Intent | null
}) {
  const navigation = useNavigation()
  const pending = navigation.state !== "idle" ? (navigation.formData?.get("intent") as Intent | undefined) : undefined
  const busy = pending !== undefined
  const canRunAgent = useCanRunAgent()
  const choice = useAgentChoice()
  const agent = choice.agent

  // Which agent the AI options use, sent with their forms.
  const agentFields = agent && (
    <>
      <input type="hidden" name="agent" value={agent} />
      {agent !== "claude" && <input type="hidden" name="model" value={choice.model} />}
    </>
  )
  const aiDisabled = !canRunAgent || !agent || busy || (agent !== "claude" && !choice.model)

  return (
    <section className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Add your resume</h1>
        <p className="mt-2 text-muted-foreground">
          Anvil tailors your resume to every job you apply for. Choose how to start; you can change anything later.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* One panel for both AI options: either way, an agent fills in the whole resume. */}
        <section
          aria-labelledby="import-with-ai"
          className="flex flex-col gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:p-5 lg:col-span-2"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <IconSparkles className="size-5 text-primary" aria-hidden />
              <h2 id="import-with-ai" className="text-lg font-semibold">
                Let Anvil fill it in
              </h2>
            </div>
            <Badge variant="secondary">Uses AI</Badge>
          </div>
          <AiNotice canRunAgent={canRunAgent} agent={agent} />
          {canRunAgent && (
            <div className="flex flex-wrap items-end gap-2">
              <AgentPicker choice={choice} disabled={busy} />
            </div>
          )}

          <div className="grid flex-1 gap-4 md:grid-cols-2">
            <OptionCard icon={<IconFileUpload />} title="Upload from a file" description="PDF, Word (.docx) or text file, up to 5 MB.">
              <Form method="post" encType="multipart/form-data" viewTransition className="flex flex-col gap-3">
                <input type="hidden" name="intent" value="upload" />
                {agentFields}
                <Input
                  type="file"
                  name="resume"
                  accept={ACCEPTED_FILE_TYPES}
                  required
                  disabled={!canRunAgent}
                  aria-label="Resume file"
                  className="cursor-pointer"
                />
                <Button type="submit" disabled={aiDisabled}>
                  {pending === "upload" ? "Reading…" : "Upload"}
                </Button>
                {errorFor === "upload" && <ErrorText>{error}</ErrorText>}
              </Form>
            </OptionCard>

            <OptionCard icon={<IconWorld />} title="Use a URL" description="A public online resume or personal site.">
              <Form method="post" viewTransition className="flex flex-col gap-3">
                <input type="hidden" name="intent" value="url" />
                {agentFields}
                <Input
                  type="url"
                  name="url"
                  placeholder="https://your-site.com/resume"
                  required
                  disabled={!canRunAgent}
                  aria-label="Resume link"
                />
                <Button type="submit" disabled={aiDisabled}>
                  {pending === "url" ? "Importing…" : "Import"}
                </Button>
                {errorFor === "url" && <ErrorText>{error}</ErrorText>}
              </Form>
              <p className="text-xs text-muted-foreground">
                <strong className="font-medium text-foreground">LinkedIn?</strong> LinkedIn doesn't let other apps read
                profiles. Open your profile, choose <em>Resources → Save to PDF</em>, and upload that file instead.
              </p>
            </OptionCard>
          </div>
        </section>

        <OptionCard
          icon={<IconPencil />}
          title="Forge it later"
          description="Start with just your name. You'll need to add your contact details, work history and skills later, before Anvil can tailor your resume. Projects are optional."
        >
          <ManualForm busy={busy} error={errorFor === "manual" ? error : null} />
        </OptionCard>
      </div>

      <div className="flex justify-start">
        <Button variant="ghost" nativeButton={false} render={<Link to="/welcome" />}>
          <IconArrowLeft />
          Back
        </Button>
      </div>
    </section>
  )
}

/** What the AI options do, that they always use AI, and which agent; or how to set one up. */
function AiNotice({ canRunAgent, agent }: { canRunAgent: boolean; agent: ReturnType<typeof useAgentChoice>["agent"] }) {
  let where = ""
  if (agent === "ollama") where = " Ollama runs on this computer, so nothing leaves it."
  else if (agent && agent !== "claude") where = ` Your resume is sent to ${agentName(agent)}. ${PROVIDERS[agent].billing}.`

  return (
    <p className="text-sm text-muted-foreground">
      Upload a file or give a link, and an AI agent{agent ? ` (${agentName(agent)})` : ""} fills in your whole resume
      for you: contact details, summary, work history, skills, projects and education, using only what's in it. Both
      always use AI.{where}{" "}
      {canRunAgent ? (
        "Forging it later doesn't use AI."
      ) : (
        <>
          No AI agent is set up yet: install Claude Code or add an API key in{" "}
          <Link to="/settings" className="font-medium underline underline-offset-4">
            Settings
          </Link>
          , or forge it later.
        </>
      )}
    </p>
  )
}

/** Starts the resume with just a name; the rest is added later from the resume pages. */
function ManualForm({ busy, error }: { busy: boolean; error: string | null }) {
  return (
    <Form method="post" viewTransition className="flex flex-col gap-3">
      <input type="hidden" name="intent" value="manual" />
      <Field label="Full name">
        {(id) => <Input id={id} name="name" required maxLength={200} autoComplete="name" />}
      </Field>
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Go to Dashboard"}
      </Button>
      {error && <ErrorText>{error}</ErrorText>}
    </Form>
  )
}

function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = `welcome-${label.toLowerCase().replace(/\s+/g, "-")}`
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
    </div>
  )
}

function OptionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-background p-5">
      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-5">
        {icon}
      </div>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="mt-auto flex flex-col gap-3">{children}</div>
    </section>
  )
}
