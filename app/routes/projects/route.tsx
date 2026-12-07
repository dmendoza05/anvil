import type { Route } from "./+types/route"

import { AddEntry, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { DeleteSectionButton, HiddenBadge, HideSectionButton } from "~/components/resume-section/section-visibility"
import { getProfile } from "~/lib/db/index.server"
import { sectionAction } from "~/lib/resume-section-action.server"
import { ProjectCard, ProjectForm } from "./components/project-card"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Projects · Anvil" }]
}

export function loader() {
  const profile = getProfile()
  return {
    hasProfile: profile !== null,
    projects: profile?.projects ?? [],
    /** Left off the resume ("hidden"), or off the Resume page and sidebar too ("removed"). */
    projectsSection: profile?.projectsSection ?? null,
    // Suggested for each project's technologies.
    skills: (profile?.skills ?? []).flatMap((group) => group.items),
  }
}

export async function action({ request }: Route.ActionArgs) {
  return sectionAction("projects", request)
}

export default function ProjectsPage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, projects, projectsSection, skills } = loaderData
  const hidden = projectsSection === "hidden"
  const keys = entryKeys(projects)

  return (
    <SectionPage
      title="Projects"
      description="Optional: side projects, open source and other work outside your roles, each with a one-line description. Click a description to edit it, or ask Claude to help write it; edit a project to change its details. Put the ones you'd most want a recruiter to see first."
      meta={
        (projects.length > 0 || hidden) && (
          <span className="flex items-center gap-2">
            {hidden && <HiddenBadge />}
            {projects.length > 0 && count(projects.length, "project")}
          </span>
        )
      }
      actions={
        // A removed section has nothing to hide or delete: adding a project brings it back.
        projectsSection !== "removed" && (
          <div className="flex flex-wrap items-center gap-1">
            <HideSectionButton title="Projects" hidden={hidden} empty={projects.length === 0} />
            <DeleteSectionButton title="Projects" entries={projects.length} noun="project" nouns="projects" />
          </div>
        )
      }
      hasProfile={hasProfile}
      fullWidth
    >
      {projects.length === 0 && (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">
          No projects yet. They're optional: with none, the Projects section is left off your resume.
        </p>
      )}
      {projects.map((project, i) => (
        <ProjectCard key={keys[i]} project={project} index={i} count={projects.length} skills={skills} />
      ))}
      <AddEntry label="Add project" editor={(onDone) => <ProjectForm index="new" skills={skills} onDone={onDone} />} />
    </SectionPage>
  )
}
