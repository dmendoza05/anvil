import type { Route } from "./+types/route"

import { AddEntry, entryKeys } from "~/components/resume-section/entry-card"
import { count, SectionPage } from "~/components/resume-section/section-page"
import { getProfile } from "~/lib/db/index.server"
import { sectionAction } from "~/lib/resume-section-action.server"
import { RoleCard, RoleForm } from "./components/role-card"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Experience · Anvil" }]
}

export function loader() {
  const profile = getProfile()
  return {
    hasProfile: profile !== null,
    roles: profile?.experience ?? [],
    // Suggested for each role's highlighted skills.
    skills: (profile?.skills ?? []).flatMap((group) => group.items),
  }
}

export async function action({ request }: Route.ActionArgs) {
  return sectionAction("experience", request)
}

export default function ExperiencePage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, roles, skills } = loaderData
  const keys = entryKeys(roles)
  const bullets = roles.reduce((n, role) => n + role.bullets.length, 0)

  return (
    <SectionPage
      title="Experience"
      description="The roles on your resume, most recent first. Hover a bullet to have Claude help rewrite it; edit a role to change its details, or write and reorder its bullets."
      meta={roles.length > 0 && `${count(roles.length, "role")} · ${count(bullets, "bullet")}`}
      hasProfile={hasProfile}
      fullWidth
    >
      {roles.length === 0 && (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">No roles yet. Add your most recent one.</p>
      )}
      {roles.map((role, i) => (
        <RoleCard key={keys[i]} role={role} index={i} count={roles.length} skills={skills} />
      ))}
      <AddEntry label="Add role" editor={(onDone) => <RoleForm index="new" skills={skills} onDone={onDone} />} />
    </SectionPage>
  )
}
