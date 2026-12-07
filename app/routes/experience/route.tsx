import type { Route } from "./+types/route"

import { AddEntry, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { getProfile } from "~/lib/db/index.server"
import { checkResume } from "~/lib/resume-check"
import { sectionAction } from "~/lib/resume-section-action.server"
import { RoleCard, RoleForm } from "./components/role-card"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Work History · Anvil" }]
}

export function loader() {
  const profile = getProfile()
  return {
    hasProfile: profile !== null,
    roles: profile?.experience ?? [],
    // The resume check's findings about roles (the sidebar's Experience count), shown on each role.
    findings: profile ? checkResume(profile).filter((f) => f.role !== undefined) : [],
    // Suggested for each role's highlighted skills.
    skills: (profile?.skills ?? []).flatMap((group) => group.items),
  }
}

export async function action({ request }: Route.ActionArgs) {
  return sectionAction("experience", request)
}

export default function ExperiencePage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, roles, skills, findings } = loaderData
  // Keyed without bullets: a bullet saved from a role's table shouldn't remount the role (and lose focus).
  const keys = entryKeys(roles.map(({ bullets: _, ...role }) => role))
  const bullets = roles.reduce((n, role) => n + role.bullets.length, 0)

  return (
    <SectionPage
      title="Work History"
      description="The roles on your resume, most recent first. Click a bullet to edit it, drag it to reorder, or ask Claude to help improve it. Add context to a bullet to tell Claude what's behind it; it never prints on your resume. Edit a role to change its details."
      meta={roles.length > 0 && `${count(roles.length, "role")} · ${count(bullets, "bullet")}`}
      hasProfile={hasProfile}
      fullWidth
    >
      {roles.length === 0 && (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">No roles yet. Add your most recent one.</p>
      )}
      {roles.map((role, i) => (
        <RoleCard
          key={keys[i]}
          role={role}
          index={i}
          count={roles.length}
          skills={skills}
          findings={findings.filter((f) => f.role === i)}
        />
      ))}
      <AddEntry label="Add role" editor={(onDone) => <RoleForm index="new" skills={skills} onDone={onDone} />} />
    </SectionPage>
  )
}
