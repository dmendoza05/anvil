import { data, Link, redirect } from "react-router"
import type { Route } from "./+types/applications-edit"

import { ApplicationForm } from "~/components/application-form"
import { AppShell } from "~/components/app-shell"
import { ResumePreviewPanel } from "~/components/resume-preview-panel"
import { getApplication, getProfile, updateApplication, ValidationError } from "~/lib/db/index.server"
import { formatDate } from "~/lib/format-date"

function parseId(id: string): number {
  const n = Number(id)
  if (!Number.isInteger(n) || n <= 0) throw data("Not found", { status: 404 })
  return n
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `Edit ${loaderData ? `${loaderData.application.role} at ${loaderData.application.company}` : "application"} · Anvil` }]
}

export function loader({ params }: Route.LoaderArgs) {
  const app = getApplication(parseId(params.id))
  if (!app) throw data("Not found", { status: 404 })
  const { resume, ...application } = app
  return {
    application,
    added: formatDate(app.createdAt),
    updated: formatDate(app.updatedAt),
    // The resume you'd send for this job: the tailored one, or the master until it's tailored.
    preview: resume ?? getProfile(),
    tailored: Boolean(resume),
  }
}

export async function action({ params, request }: Route.ActionArgs) {
  const id = parseId(params.id)
  const form = await request.formData()
  try {
    if (!updateApplication(id, Object.fromEntries(form))) throw data("Not found", { status: 404 })
  } catch (error) {
    if (error instanceof ValidationError) return data({ error: error.message }, { status: 400 })
    throw error
  }
  return redirect(`/applications?match=${id}`)
}

export default function EditApplication({ loaderData, actionData }: Route.ComponentProps) {
  const { application, added, updated, preview, tailored } = loaderData

  return (
    <AppShell crumbs={[{ label: "Job Applications", to: "/applications" }, { label: "Edit" }]}>
      <header className="max-w-2xl">
        <h1 className="text-2xl font-semibold">Edit application</h1>
        <p className="mt-1 text-muted-foreground">
          Added {added}
          {updated !== added && ` · last changed ${updated}`}
        </p>
      </header>

      <div className="grid items-start gap-8 xl:grid-cols-2">
        <ApplicationForm
          initial={application}
          submitLabel="Save changes"
          cancelTo="/applications"
          error={actionData?.error}
        />
        {preview ? (
          <ResumePreviewPanel
            profile={preview}
            company={application.company}
            title={tailored ? "Your resume for this job" : "Your master resume"}
            note={
              <>
                {tailored ? "Tailored for this application. " : "Not tailored for this job yet. "}
                <Link to={`/applications/${application.id}/resume`} className="underline underline-offset-4">
                  {tailored ? "Edit tailored resume" : "Tailor it"}
                </Link>
              </>
            }
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            <Link to="/user" className="underline underline-offset-4">
              Set up your profile
            </Link>{" "}
            to see your resume here.
          </p>
        )}
      </div>
    </AppShell>
  )
}
