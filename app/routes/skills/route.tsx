import { data, Link } from "react-router"
import type { Route } from "./+types/route"

import { AppShell } from "~/components/app-shell/app-shell"
import { Button } from "~/components/ui/button"
import {
  addSkillGroup,
  addSkillToGroup,
  getProfile,
  listRatedSkills,
  moveSkill,
  moveSkillGroup,
  moveSkillGroupTo,
  moveSkillTo,
  removeSkill,
  removeSkillGroup,
  renameSkill,
  renameSkillGroup,
  saveSkillNote,
  ValidationError,
} from "~/lib/db/index.server"
import { AddGroupForm, SkillGroupsTable } from "./components/skill-groups-table"

export function meta({}: Route.MetaArgs) {
  return [{ title: "Skills · Anvil" }]
}

export function loader() {
  return { hasProfile: getProfile() !== null, groups: listRatedSkills() }
}

export type SkillsAction = { ok: true } | { ok: false; error: string }

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  try {
    switch (form.get("intent")) {
      case "rate":
        saveSkillNote({ kind: form.get("kind"), name: form.get("name"), rating: form.get("rating") })
        break
      case "explain":
        saveSkillNote({ kind: form.get("kind"), name: form.get("name"), explanation: form.get("explanation") })
        break
      case "add-group":
        addSkillGroup(form.get("label"))
        break
      case "rename-group":
        renameSkillGroup(form.get("group"), form.get("label"))
        break
      case "remove-group":
        removeSkillGroup(form.get("group"))
        break
      case "move-group":
        moveSkillGroup(form.get("group"), form.get("direction"))
        break
      case "move-group-to":
        moveSkillGroupTo(form.get("group"), form.get("position"))
        break
      case "add-skill":
        addSkillToGroup(form.get("group"), form.get("skill"))
        break
      case "rename-skill":
        renameSkill(form.get("group"), form.get("skill"), form.get("name"))
        break
      case "remove-skill":
        removeSkill(form.get("group"), form.get("skill"))
        break
      case "move-skill":
        moveSkill(form.get("group"), form.get("skill"), form.get("direction"))
        break
      case "move-skill-to":
        moveSkillTo(form.get("group"), form.get("skill"), form.get("position"))
        break
      default:
        return data<SkillsAction>({ ok: false, error: "Unknown action." }, { status: 400 })
    }
    return { ok: true } satisfies SkillsAction
  } catch (error) {
    if (error instanceof ValidationError) {
      return data<SkillsAction>({ ok: false, error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function Skills({ loaderData }: Route.ComponentProps) {
  const { hasProfile, groups } = loaderData

  return (
    <AppShell crumbs={[{ label: "Skills" }]}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold">Skills</h1>
          <p className="text-sm text-muted-foreground">
            Your skill list: add, rename and reorder skills and groups, rate how well you know each one, and
            say what you've done with it. When a resume is tailored for a job, you or Claude pick from this
            list and can reword a skill for that job without changing it here. Ratings and context never
            print on a resume.
          </p>
        </div>
        {hasProfile && groups.length > 0 && <AddGroupForm className="border-none p-0" />}
      </header>

      {!hasProfile ? (
        <section className="flex flex-col items-center gap-3 rounded-xl border p-10 text-center">
          <p className="text-sm text-muted-foreground">
            Set up your resume first. Uploading a resume fills in your skills to start from.
          </p>
          <Button variant="outline" nativeButton={false} render={<Link to="/resume" />}>
            Set up profile
          </Button>
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          {groups.length === 0 ? (
            <section className="flex flex-col items-center gap-3 rounded-xl border p-10 text-center">
              <p className="text-sm text-muted-foreground">
                No skills yet. Add a group, like "Languages" or "Cloud", then the skills in it.
              </p>
              <AddGroupForm center className="w-full border-none p-0" />
            </section>
          ) : (
            <SkillGroupsTable groups={groups} />
          )}
          {/* Repeat the header's add form at the bottom only once the list is long enough to scroll past it. */}
          {groups.length >= 2 && <AddGroupForm />}
        </div>
      )}
    </AppShell>
  )
}
