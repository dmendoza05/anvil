import { data, redirect } from "react-router"
import type { Route } from "./+types/route"

import { AGENT_RUN_PARAM } from "~/lib/agent-run-param"
import { ApplicationForm } from "~/components/application-form"
import { AppShell } from "~/components/app-shell/app-shell"
import { readJobPosting } from "~/lib/agents/job-details.server"
import { agentFromForm, AgentUnavailableError, isSameOrigin, startAgentJob } from "~/lib/agents/jobs.server"
import { createApplication, getProfile, ValidationError } from "~/lib/db/index.server"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Add application · Anvil" }]
}

/**
 * Adds an application, from the Add dialog or this page. `source` says where the
 * job's details come from: "manual" (the form's fields, the default), or "url"
 * / "text", which an AI agent reads first (readJobPosting). Then the
 * application's page opens, which scores the keyword match (intent=match, or
 * save). With intent=tailor, the agent also starts tailoring the resume for
 * it, and the page opens following that run (?agent=…).
 */
export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  const source = String(form.get("source") ?? "manual")
  const tailor = form.get("intent") === "tailor"
  try {
    // AI runs only for the local user, and only from Anvil's own pages.
    const needsAgent = source !== "manual" || tailor
    if (needsAgent && !isSameOrigin(request)) throw data("Forbidden", { status: 403 })
    const agent = needsAgent ? await agentFromForm(form, request) : null

    const fields =
      source === "manual"
        ? Object.fromEntries(form)
        : {
            ...(await readJobPosting(
              source === "url" ? { url: String(form.get("url") ?? "") } : { text: String(form.get("text") ?? "") },
              agent!,
            )),
            // "I already applied": its status and dates; otherwise a work in progress.
            status: form.get("status") || "wip",
            startedOn: form.get("startedOn"),
            submittedOn: form.get("submittedOn"),
            respondedOn: form.get("respondedOn"),
          }
    if (source !== "manual" && (!fields.company || !fields.role)) {
      throw new ValidationError(
        "Couldn't find the company or the role in the posting. Add the job on the Manual tab instead.",
      )
    }
    const { id } = createApplication(fields)

    // Only a work in progress is tailored: one already applied to is kept for tracking.
    if (tailor && agent && getProfile() && fields.status === "wip") {
      const job = startAgentJob({ kind: "tailor", applicationId: id }, agent)
      return redirect(`/applications/${id}/edit?${AGENT_RUN_PARAM}=${job.id}`)
    }
    // Open the new application's page, to start on its resume.
    return redirect(`/applications/${id}/edit`)
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AgentUnavailableError) {
      return data({ error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function NewApplication({ actionData }: Route.ComponentProps) {
  return (
    <AppShell crumbs={[{ label: "Job Applications", to: "/applications" }, { label: "Add" }]}>
      <header className="max-w-2xl">
        <h1 className="text-2xl font-semibold">Add an application</h1>
        <p className="mt-1 text-muted-foreground">
          Save the job you're applying to. Paste the full job description so Anvil can score how well your
          resume matches it and tailor your resume to it.
        </p>
      </header>

      <ApplicationForm submitLabel="Save application" cancelTo="/applications" error={actionData?.error} />
    </AppShell>
  )
}
