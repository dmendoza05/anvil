import { data, redirect } from "react-router"
import type { Route } from "./+types/route"

import { cn } from "cn"
import { AGENT_RUN_PARAM } from "~/lib/agent-run-param"
import { AppLogo } from "~/components/app-logo"
import {
  getTargetRole,
  hasAnyUserData,
  nameProfileFromData,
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
 * /welcome: onboarding, between the home page and the dashboard. Only for an
 * Anvil with no user data in it (a first run, or after Delete everything): it
 * redirects to the dashboard otherwise (see hasAnyUserData).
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
  // Only for an Anvil with nothing in it yet (first run, or just reset).
  if (hasAnyUserData()) throw redirect("/dashboard")
  const step: Step = new URL(request.url).searchParams.get("step") === "resume" ? "resume" : "role"
  return { step, role: getTargetRole() }
}

export type Intent = "role" | "upload" | "url" | "manual"

export async function action({ request }: Route.ActionArgs) {
  // Reject oversized uploads before reading the body.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return data({ intent: "upload" as Intent, error: "Files can be at most 5 MB." }, { status: 413 })
  }
  // Same rule as the loader: the steps can't be posted to once there's data.
  if (hasAnyUserData()) throw redirect("/dashboard")
  const form = await request.formData()
  const intent = form.get("intent") as Intent

  try {
    switch (intent) {
      case "role":
        setTargetRole(String(form.get("role") ?? ""))
        nameProfileFromData()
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
        // The dashboard shows the run's progress (?agent=<id>) and reloads with the resume when it's done.
        throw redirect(`/dashboard?${AGENT_RUN_PARAM}=${encodeURIComponent(job.id)}`)
      }

      case "manual":
        saveContact(form)
        nameProfileFromData()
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
    <main className="flex min-h-svh flex-col items-center px-4 py-10 sm:px-6 sm:py-16">
      <header className="mb-8 flex flex-col items-center gap-4 text-center text-white">
        {/* Named like the home page's and the sidebar's logo, so it glides between them (see app.css). */}
        <AppLogo className="size-14 drop-shadow-lg [view-transition-name:anvil-logo]" decorative />
        <p className="rounded-full bg-black/20 px-3 py-1 text-sm font-medium ring-1 ring-white/20 backdrop-blur-sm">
          Step {step === "role" ? 1 : 2} of 2
        </p>
      </header>
      {/* A frosted card keeps the step readable over the moving background. */}
      <div
        className={cn(
          "w-full rounded-3xl bg-background/90 p-6 shadow-2xl ring-1 ring-black/5 backdrop-blur-xl sm:p-8",
          step === "role" ? "max-w-2xl" : "max-w-5xl",
        )}
      >
        {step === "role" ? (
          <RoleStep role={role} error={errorFor === "role" ? error : null} />
        ) : (
          <ResumeStep error={error} errorFor={errorFor} />
        )}
      </div>
    </main>
  )
}
