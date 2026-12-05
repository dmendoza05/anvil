import { data, redirect } from "react-router"
import type { Route } from "./+types/route"

import { AppLogo } from "~/components/app-logo"
import {
  getProfile,
  getTargetRole,
  saveContact,
  saveResumeImport,
  setTargetRole,
  ValidationError,
} from "~/lib/db/index.server"
import { agentFromForm, AgentUnavailableError, isLocalUser, startAgentJob } from "~/lib/agents/jobs.server"
import { extractTextFromFile, extractTextFromUrl } from "~/lib/import/extract.server"
import { MAX_UPLOAD_BYTES } from "~/lib/import/limits"
import { RoleStep } from "./components/role-step"
import { ResumeStep } from "./components/resume-step"

/**
 * /welcome: onboarding, between the home page and the dashboard, for someone
 * with no resume yet.
 * 1. The role or job they're looking for (?step=role, the default)
 * 2. Their resume (?step=resume): upload a file or import a link, which an AI
 *    agent turns into the resume in the background, or type the basics in.
 * Then the dashboard, following the agent's run if one started.
 */

export function meta({}: Route.MetaArgs) {
  return [{ title: "Welcome · Anvil" }]
}

export type Step = "role" | "resume"

export function loader({ request }: Route.LoaderArgs) {
  // Already set up: nothing to onboard.
  if (getProfile()) throw redirect("/dashboard")
  const step: Step = new URL(request.url).searchParams.get("step") === "resume" ? "resume" : "role"
  return { step, role: getTargetRole() }
}

export type Intent = "role" | "upload" | "url" | "manual"

export async function action({ request }: Route.ActionArgs) {
  // Reject oversized uploads before reading the body.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return data({ intent: "upload" as Intent, error: "Files can be at most 5 MB." }, { status: 413 })
  }
  const form = await request.formData()
  const intent = form.get("intent") as Intent

  try {
    switch (intent) {
      case "role":
        setTargetRole(String(form.get("role") ?? ""))
        throw redirect("/welcome?step=resume")

      case "upload":
      case "url": {
        // These always hand the text to an AI agent: make sure one can run before reading anything.
        if (!isLocalUser(request)) throw new ValidationError("AI agents only run on the computer Anvil runs on.")
        const agent = await agentFromForm(form, request)
        if (intent === "upload") {
          const file = form.get("resume")
          if (!(file instanceof File) || !file.name) throw new ValidationError("Choose a file to upload.")
          saveResumeImport({ source: "file", sourceName: file.name, text: await extractTextFromFile(file) })
        } else {
          const { url, text } = await extractTextFromUrl(String(form.get("url") ?? ""))
          saveResumeImport({ source: "url", sourceName: url, text })
        }
        const job = startAgentJob({ kind: "import" }, agent)
        // The dashboard shows the run's progress (?claude=<id>) and reloads with the resume when it's done.
        throw redirect(`/dashboard?claude=${encodeURIComponent(job.id)}`)
      }

      case "manual":
        saveContact(form)
        throw redirect("/dashboard")

      default:
        return data({ intent, error: "Unknown action." }, { status: 400 })
    }
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AgentUnavailableError) {
      return data({ intent, error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function Welcome({ loaderData, actionData }: Route.ComponentProps) {
  const { step, role } = loaderData
  const error = actionData?.error ?? null
  const errorFor = actionData?.intent ?? null

  return (
    <main className="flex min-h-svh flex-col items-center bg-muted/30 px-6 py-10 sm:py-16">
      <div className="flex w-full max-w-4xl flex-col gap-8">
        <header className="flex flex-col items-center gap-4 text-center">
          {/* Named like the home page's and the sidebar's logo, so it glides between them (see app.css). */}
          <AppLogo className="size-14 [view-transition-name:anvil-logo]" decorative />
          <p className="text-sm font-medium text-muted-foreground">Step {step === "role" ? 1 : 2} of 2</p>
        </header>
        {step === "role" ? (
          <RoleStep role={role} error={errorFor === "role" ? error : null} />
        ) : (
          <ResumeStep error={error} errorFor={errorFor} />
        )}
      </div>
    </main>
  )
}
