import { data, redirect } from "react-router"
import type { Route } from "./+types/route"

import { ApplicationForm } from "~/routes/applications/components/application-form"
import { AppShell } from "~/components/app-shell/app-shell"
import { createApplication, ValidationError } from "~/lib/db/index.server"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Add application · Anvil" }]
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  let id: number
  try {
    id = createApplication(Object.fromEntries(form)).id
  } catch (error) {
    if (error instanceof ValidationError) {
      return data({ error: error.message }, { status: 400 })
    }
    throw error
  }
  // Open the new application's keyword-match breakdown.
  return redirect(`/applications?match=${id}`)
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
