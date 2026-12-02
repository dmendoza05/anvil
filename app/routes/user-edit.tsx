import { data, redirect } from "react-router"
import type { Route } from "./+types/user-edit"

import { AppShell } from "~/components/app-shell"
import { ClaudeImportHint } from "~/components/claude-import-hint"
import { friendlyProfileError, ProfileEditor } from "~/components/profile-editor"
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
    saveProfile(JSON.parse(String(form.get("profile") ?? "null")))
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data({ error: friendlyProfileError(error.message) }, { status: 400 })
    }
    throw error
  }
  return redirect("/user")
}

export default function EditProfile({ loaderData, actionData }: Route.ComponentProps) {
  const { isNew, initial, resumeImport } = loaderData

  return (
    <AppShell crumbs={[{ label: "Your details", to: "/user" }, { label: isNew ? "Set up" : "Edit" }]}>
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

      <ProfileEditor initial={initial} error={actionData?.error} cancelTo="/user" />
    </AppShell>
  )
}
