import { useState } from "react"
import { data, redirect } from "react-router"
import type { Route } from "./+types/route"

import { AppShell } from "~/components/app-shell/app-shell"
import { ClaudeImportHint } from "~/routes/resume/components/claude-import-hint"
import { friendlyProfileError, ProfileEditor } from "~/components/profile-editor"
import { ResumePreviewPanel } from "~/components/resume-preview/resume-preview-panel"
import type { Profile } from "~/lib/db/profile.server"
import { getProfile, getResumeImport, saveProfile, ValidationError } from "~/lib/db/index.server"
import { detectBasics } from "~/lib/import/detect"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Edit profile · Anvil" }]
}

export function loader() {
  const profile = getProfile()
  const resumeImport = getResumeImport()
  return {
    isNew: !profile,
    // New profiles start from whatever we could detect in an imported resume.
    initial: profile ?? (resumeImport ? detectBasics(resumeImport.text) : {}),
    resumeImport,
  }
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  try {
    const posted = JSON.parse(String(form.get("profile") ?? "null"))
    // The skill list belongs to the Skills page: keep the saved one, so this
    // form (which only passes skills through) never undoes a change made there.
    const current = getProfile()
    saveProfile(current && posted && typeof posted === "object" ? { ...posted, skills: current.skills } : posted)
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data({ error: friendlyProfileError(error.message) }, { status: 400 })
    }
    throw error
  }
  return redirect("/resume")
}

export default function EditProfile({ loaderData, actionData }: Route.ComponentProps) {
  const { isNew, initial, resumeImport } = loaderData
  // The editor reports the whole profile on every change (and once on mount).
  const [draft, setDraft] = useState<Profile | null>(null)

  return (
    <AppShell crumbs={[{ label: "Master Resume", to: "/resume" }, { label: isNew ? "Set up" : "Edit" }]}>
      <header className="max-w-3xl">
        <h1 className="text-2xl font-semibold">{isNew ? "Finish your profile" : "Edit profile"}</h1>
        {isNew && resumeImport && (
          <p className="mt-1 text-muted-foreground">
            We filled in what we could find in <span className="break-all">{resumeImport.sourceName}</span>.
            Check it and add the rest.
          </p>
        )}
      </header>

      {resumeImport && (
        <details className="max-w-3xl rounded-xl border p-4">
          <summary className="cursor-pointer font-medium">Text from your resume</summary>
          <div className="mt-3 flex flex-col gap-3">
            <ClaudeImportHint />
            <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
              {resumeImport.text}
            </pre>
          </div>
        </details>
      )}

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-2">
        <ProfileEditor
          initial={initial}
          error={actionData?.error}
          cancelTo="/resume"
          skillsManagedAt="/skills"
          onChange={setDraft}
        />
        {draft && (
          <ResumePreviewPanel
            profile={draft}
            title="Preview"
            note="Updates as you edit, including changes you haven't saved."
          />
        )}
      </div>
    </AppShell>
  )
}
