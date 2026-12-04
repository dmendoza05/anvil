import type { Route } from "./+types/route"

import { AddEntry, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { getProfile } from "~/lib/db/index.server"
import { sectionAction } from "~/lib/resume-section-action.server"
import { ProjectCard, ProjectForm } from "./components/project-card"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Projects · Anvil" }]
}

export function loader() {
  const profile = getProfile()
  return { hasProfile: profile !== null, projects: profile?.projects ?? [] }
}

export async function action({ request }: Route.ActionArgs) {
  return sectionAction("projects", request)
}

export default function ProjectsPage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, projects } = loaderData
  const keys = entryKeys(projects)

  return (
    <SectionPage
      title="Projects"
      description="Side projects, open source and other work outside your roles. Put the ones you'd most want a recruiter to see first."
      meta={projects.length > 0 && count(projects.length, "project")}
      hasProfile={hasProfile}
      fullWidth
    >
      {projects.length === 0 && (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">No projects yet.</p>
      )}
      {projects.map((project, i) => (
        <ProjectCard key={keys[i]} project={project} index={i} count={projects.length} />
      ))}
      <AddEntry label="Add project" editor={(onDone) => <ProjectForm index="new" onDone={onDone} />} />
    </SectionPage>
  )
}
