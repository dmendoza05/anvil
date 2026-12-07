import { data, redirect } from "react-router";
import type { Route } from "./+types/route";

import { isAnyChatRunning } from "~/lib/agents/claude-chat.server";
import { isAnyAgentJobRunning, isSameOrigin } from "~/lib/agents/jobs.server";
import {
  createProfile,
  getDb,
  getProfileDb,
  renameProfile,
  saveProfile,
  setTargetRole,
  switchProfile,
} from "~/lib/db/index.server";

/**
 * POST /api/profiles: the profile switcher at the top of the sidebar.
 * - intent=switch, id=<profile id>: makes it the active profile, then opens its dashboard
 * - intent=create, role=<position they're looking for>, fullName=<their name> (at least one):
 *   adds a profile with the current settings, switches to it. The switcher shows the
 *   position as its name and the full name under it (just the name when there's no position).
 * - intent=rename, id=<profile id>, name=<name>, label=<secondary label, empty for none>
 *
 * Switching waits while Claude or another agent is working, since that work
 * writes to the profile it started in.
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });
  const form = await request.formData();
  const intent = form.get("intent");
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "");
  const label = String(form.get("label") ?? "");
  const role = String(form.get("role") ?? "").trim();
  const fullName = String(form.get("fullName") ?? "").trim();

  if (intent !== "switch" && intent !== "create" && intent !== "rename") throw data("Unknown intent", { status: 400 });
  if (intent !== "rename" && (isAnyChatRunning() || isAnyAgentJobRunning())) {
    return data({ error: "busy" as const }, { status: 409 });
  }

  try {
    if (intent === "rename") {
      renameProfile(id, name, label);
      return { ok: true };
    }
    if (intent === "switch") {
      switchProfile(id);
    } else {
      if (!role && !fullName) throw new Error("Give the position you're looking for or your name.");
      const profile = role ? createProfile(role, fullName) : createProfile(fullName);
      // Start with this profile's settings (language, timezone, estimates), not the defaults.
      // The role sought is the new profile's own, not the one it was made from.
      const settings = getDb()
        .prepare("SELECT key, value FROM app_settings WHERE key != 'target_role'")
        .all() as { key: string; value: string }[];
      const insert = getProfileDb(profile.id).prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)");
      for (const row of settings) insert.run(row.key, row.value);
      switchProfile(profile.id);
      // getDb() is the new profile's now: seed it with what the user gave.
      if (role) setTargetRole(role);
      // Projects isn't a default section: it starts removed, added back from "Add section".
      if (fullName) saveProfile({ name: fullName, skills: [], experience: [], languages: [], projects: [], education: [], projectsSection: "removed" });
    }
  } catch (error) {
    return data({ error: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
  return redirect("/dashboard");
}
