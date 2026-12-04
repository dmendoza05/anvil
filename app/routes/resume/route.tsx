import { data, Form, Link, redirect, useNavigation } from "react-router"
import type { Route } from "./+types/route"
import { IconCircleCheck, IconFileUpload, IconListCheck, IconPencil, IconWorld } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell/app-shell"
import { ClaudeImportHint } from "~/routes/resume/components/claude-import-hint"
import { ResumePreviewPanel } from "~/components/resume-preview/resume-preview-panel"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import {
  clearResumeImport,
  getProfile,
  getResumeImport,
  saveResumeImport,
  ValidationError,
} from "~/lib/db/index.server"
import { extractTextFromFile, extractTextFromUrl } from "~/lib/import/extract.server"
import { checkResume, type Finding } from "~/lib/resume-check"
import { ACCEPTED_FILE_TYPES, MAX_UPLOAD_BYTES } from "~/lib/import/limits"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Master Resume · Anvil" }]
}

export function loader() {
  const resumeImport = getResumeImport()
  const profile = getProfile()
  return {
    profile,
    findings: profile ? checkResume(profile) : [],
    // Only what the page shows; the text itself stays on the server.
    pendingImport: resumeImport && { source: resumeImport.source, sourceName: resumeImport.sourceName },
  }
}

type Intent = "upload" | "url" | "discard-import"

export async function action({ request }: Route.ActionArgs) {
  // Reject oversized uploads before reading the body.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return data({ intent: "upload" as Intent, error: "Files can be at most 5 MB." }, { status: 413 })
  }
  const form = await request.formData()
  const intent = form.get("intent") as Intent

  try {
    switch (intent) {
      case "upload": {
        const file = form.get("resume")
        if (!(file instanceof File) || !file.name) throw new ValidationError("Choose a file to upload.")
        const text = await extractTextFromFile(file)
        saveResumeImport({ source: "file", sourceName: file.name, text })
        return redirect("/resume/edit")
      }
      case "url": {
        const { url, text } = await extractTextFromUrl(String(form.get("url") ?? ""))
        saveResumeImport({ source: "url", sourceName: url, text })
        return redirect("/resume/edit")
      }
      case "discard-import":
        clearResumeImport()
        return { intent, error: null }
      default:
        return data({ intent, error: "Unknown action." }, { status: 400 })
    }
  } catch (error) {
    if (error instanceof ValidationError) {
      return data({ intent, error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function MasterResume({ loaderData, actionData }: Route.ComponentProps) {
  const { profile, findings, pendingImport } = loaderData

  return (
    <AppShell crumbs={[{ label: "Master Resume" }]}>
      {pendingImport && <PendingImport sourceName={pendingImport.sourceName} hasProfile={Boolean(profile)} />}
      {profile ? (
        <ProfileOverview profile={profile} findings={findings} />
      ) : (
        <Welcome error={actionData?.error ?? null} errorFor={actionData?.intent ?? null} />
      )}
    </AppShell>
  )
}

// ---------- first-time experience ----------

function Welcome({ error, errorFor }: { error: string | null; errorFor: Intent | null }) {
  const navigation = useNavigation()
  const busy = (intent: Intent) =>
    navigation.state === "submitting" && navigation.formData?.get("intent") === intent

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 py-6">
      <header className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Let's set up your profile</h1>
        <p className="mt-2 text-muted-foreground">
          Your profile is the master resume Anvil tailors for every job. Choose how to start; you can
          change anything later.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <OptionCard
          icon={<IconFileUpload />}
          title="Upload a resume"
          description="PDF, Word (.docx) or text file, up to 5 MB."
        >
          <Form method="post" encType="multipart/form-data" className="flex flex-col gap-3">
            <input type="hidden" name="intent" value="upload" />
            <Input
              type="file"
              name="resume"
              accept={ACCEPTED_FILE_TYPES}
              required
              aria-label="Resume file"
              className="cursor-pointer"
            />
            <Button type="submit" disabled={busy("upload")}>
              {busy("upload") ? "Reading…" : "Upload"}
            </Button>
            {errorFor === "upload" && <ErrorText>{error}</ErrorText>}
          </Form>
        </OptionCard>

        <OptionCard
          icon={<IconWorld />}
          title="Import from the web"
          description="A public online resume or personal site."
        >
          <Form method="post" className="flex flex-col gap-3">
            <input type="hidden" name="intent" value="url" />
            <Input type="url" name="url" placeholder="https://your-site.com/resume" required aria-label="Resume link" />
            <Button type="submit" disabled={busy("url")}>
              {busy("url") ? "Importing…" : "Import"}
            </Button>
            {errorFor === "url" && <ErrorText>{error}</ErrorText>}
          </Form>
          <p className="text-xs text-muted-foreground">
            <strong className="font-medium text-foreground">LinkedIn?</strong> LinkedIn doesn't let other
            apps read profiles. Open your profile, choose <em>Resources → Save to PDF</em>, and upload that
            file instead.
          </p>
        </OptionCard>

        <OptionCard
          icon={<IconPencil />}
          title="Enter it by hand"
          description="Type in your experience, skills and projects."
        >
          <Button variant="outline" nativeButton={false} render={<Link to="/resume/edit" />}>
            Start typing
          </Button>
        </OptionCard>
      </div>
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
    <section className="flex flex-col gap-4 rounded-xl border p-5">
      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-5">
        {icon}
      </div>
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="mt-auto flex flex-col gap-3">{children}</div>
    </section>
  )
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  )
}

function PendingImport({ sourceName, hasProfile }: { sourceName: string; hasProfile: boolean }) {
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          Imported text from <span className="break-all">{sourceName}</span> is ready.
        </p>
        <ClaudeImportHint />
      </div>
      <div className="flex gap-2">
        {!hasProfile && (
          <Button nativeButton={false} render={<Link to="/resume/edit" />}>
            Finish by hand
          </Button>
        )}
        <Form method="post">
          <input type="hidden" name="intent" value="discard-import" />
          <Button type="submit" variant="ghost">
            Discard
          </Button>
        </Form>
      </div>
    </section>
  )
}

// ---------- profile overview ----------

type Profile = NonNullable<Route.ComponentProps["loaderData"]["profile"]>

function ProfileOverview({ profile, findings }: { profile: Profile; findings: Finding[] }) {
  const contacts = [profile.location, profile.email, profile.website, profile.linkedin, profile.github].filter(Boolean)
  const education = profile.education ?? []

  return (
    <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-2">
      <div className="flex flex-col gap-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold">{profile.name}</h1>
            {profile.headline && <p className="text-muted-foreground">{profile.headline}</p>}
            {contacts.length > 0 && <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">{contacts.join(" | ")}</p>}
          </div>
          <Button variant="outline" nativeButton={false} render={<Link to="/resume/edit" />}>
            <IconPencil />
            Edit profile
          </Button>
        </header>

        <ResumeCheck findings={findings} />

        {profile.summary && <p className="leading-relaxed">{profile.summary}</p>}

        <OverviewSection id="skills" title="Skills" empty={profile.skills.length === 0}>
          <dl className="grid gap-2 text-sm sm:grid-cols-[minmax(6rem,10rem)_minmax(0,1fr)]">
            {profile.skills.map((group, i) => (
              <div key={i} className="contents">
                <dt className="font-medium">{group.label}</dt>
                <dd className="text-muted-foreground">{group.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </OverviewSection>

        <OverviewSection id="experience" title="Experience" empty={profile.experience.length === 0}>
          <ul className="flex flex-col gap-6">
            {profile.experience.map((exp, i) => (
              <li key={i}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <p>
                    <span className="font-medium">{exp.title}</span>, {exp.company}
                    {exp.location && <span className="text-muted-foreground"> – {exp.location}</span>}
                  </p>
                  {(exp.start || exp.end) && (
                    <p className="text-sm text-muted-foreground">{[exp.start, exp.end].filter(Boolean).join(" – ")}</p>
                  )}
                </div>
                {exp.bullets.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {exp.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                )}
                {exp.technologies && exp.technologies.length > 0 && (
                  <p className="mt-1.5 text-xs text-muted-foreground italic">
                    <span className="font-semibold">Technologies:</span> {exp.technologies.join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </OverviewSection>

        <OverviewSection id="projects" title="Projects" empty={profile.projects.length === 0}>
          <ul className="flex flex-col gap-3 text-sm">
            {profile.projects.map((project, i) => (
              <li key={i}>
                <p className="font-medium break-words">
                  {project.name}
                  {project.url && <span className="font-normal text-muted-foreground"> | {project.url}</span>}
                </p>
                {project.description && <p className="text-muted-foreground">{project.description}</p>}
                {project.technologies && project.technologies.length > 0 && (
                  <p className="text-xs text-muted-foreground italic">
                    <span className="font-semibold">Technologies:</span> {project.technologies.join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </OverviewSection>

        <OverviewSection id="education" title="Education" empty={education.length === 0}>
          <ul className="flex flex-col gap-2 text-sm">
            {education.map((ed, i) => (
              <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p>
                  <span className="font-medium">{ed.degree ?? ed.institution}</span>
                  {ed.degree && `, ${ed.institution}`}
                  {ed.location && <span className="text-muted-foreground"> – {ed.location}</span>}
                </p>
                {ed.date && <p className="text-muted-foreground">{ed.date}</p>}
              </li>
            ))}
          </ul>
        </OverviewSection>

        <OverviewSection id="languages" title="Languages" empty={profile.languages.length === 0}>
          <p className="text-sm">{profile.languages.join(", ")}</p>
        </OverviewSection>
      </div>

      <ResumePreviewPanel
        profile={profile}
        title="Preview"
        note="Your master resume as recruiters see it. Each job gets its own tailored copy."
      />
    </div>
  )
}

/** Results of the resume-builder skill's checklist (app/lib/resume-check.ts). */
function ResumeCheck({ findings }: { findings: Finding[] }) {
  const fixes = findings.filter((f) => f.severity === "fix").length
  const suggestions = findings.length - fixes

  return (
    <aside aria-labelledby="resume-check" className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-center gap-2">
        {findings.length === 0 ? (
          <IconCircleCheck className="size-5 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <IconListCheck className="size-5 text-muted-foreground" />
        )}
        <h2 id="resume-check" className="font-semibold">
          Resume check
        </h2>
      </div>
      <p className="text-sm text-muted-foreground">
        {findings.length === 0
          ? "No issues found against the resume-builder checklist."
          : `${fixes ? `${fixes} to fix` : ""}${fixes && suggestions ? ", " : ""}${suggestions ? `${suggestions} suggestion${suggestions === 1 ? "" : "s"}` : ""}. Based on Harvard Career Services and r/EngineeringResumes guidance.`}
      </p>
      {findings.length > 0 && (
        <ul className="flex max-h-[32rem] flex-col gap-3 overflow-y-auto text-sm">
          {findings.map((f, i) => (
            <li key={i} className="flex gap-2">
              <span
                className={`mt-1.5 size-2 shrink-0 rounded-full ${f.severity === "fix" ? "bg-amber-500" : "bg-sky-500"}`}
                aria-label={f.severity === "fix" ? "To fix" : "Suggestion"}
              />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{f.where}</p>
                <p>{f.message}</p>
                {f.excerpt && <p className="truncate text-xs text-muted-foreground italic">“{f.excerpt}”</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {findings.length > 0 && (
        <p className="border-t pt-3 text-xs text-muted-foreground">
          Want help rewriting? Run{" "}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">/mcp__anvil__improve_resume</code> in
          Claude Code.
        </p>
      )}
    </aside>
  )
}

function OverviewSection({
  id,
  title,
  empty,
  children,
}: {
  id: string
  title: string
  empty: boolean
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-4 border-t pt-6">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {empty ? (
        <p className="text-sm text-muted-foreground">
          Nothing here yet.{" "}
          <Link to={`/resume/edit#${id}`} className="underline underline-offset-4">
            Add {title.toLowerCase()}
          </Link>
        </p>
      ) : (
        children
      )}
    </section>
  )
}
