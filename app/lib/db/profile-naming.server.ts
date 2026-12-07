import { getTargetRole } from "./app-settings.server";
import { getProfile } from "./profile.server";
import { getActiveProfileId, listProfiles, renameProfile } from "./profiles.server";

/**
 * Names the open profile in the sidebar's switcher from what the user told
 * Anvil: the position they're looking for is its name, the full name on their
 * resume the line under it. Fills in only what's missing, so a name or label
 * the user chose (or gave when creating the profile) is never replaced.
 * Called after onboarding's steps and after a resume import.
 */
export function nameProfileFromData() {
  const id = getActiveProfileId();
  const entry = listProfiles().find((p) => p.id === id);
  if (!entry) return;
  const role = getTargetRole();
  const fullName = getProfile()?.name.trim() || null;

  let name = entry.name;
  let label = entry.label ?? null;
  if (!name) name = role ?? fullName;
  if (!label && fullName && fullName !== name) label = fullName;
  if (!name || (name === entry.name && label === (entry.label ?? null))) return;
  renameProfile(id, name, label ?? "");
}
