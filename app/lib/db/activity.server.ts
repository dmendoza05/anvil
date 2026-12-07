import { getTimeZone } from "./app-settings.server";
import { getDb } from "./client.server";
import type { Profile } from "./profile.server";
import { localDayKey } from "../format-date";
import type { ResumeActivitySection } from "../resume-activity";

// A record of which parts of the resume changed on which day, for the
// dashboard calendar. saveProfile compares the profile before and after and
// records each section that differs; skill ratings and explanations, which
// live outside the profile, count as the Skills section.

const CONTACT_FIELDS = ["name", "headline", "location", "email", "website", "linkedin", "github"] as const;

/** Each section's part of a profile, comparable as JSON. */
const parts: { [S in ResumeActivitySection]: (p: Profile) => unknown } = {
  contact: (p) => CONTACT_FIELDS.map((f) => p[f] ?? ""),
  summary: (p) => p.summary ?? "",
  skills: (p) => p.skills,
  experience: (p) => p.experience,
  projects: (p) => p.projects,
  education: (p) => p.education ?? [],
  languages: (p) => p.languages,
  custom: (p) => p.customSections ?? [],
};

const EMPTY: Profile = { name: "", skills: [], experience: [], languages: [], projects: [], education: [], customSections: [] };

/** The sections that differ between two versions of the profile (none before it counts as empty). */
function changedSections(before: Profile | null, after: Profile): ResumeActivitySection[] {
  return (Object.keys(parts) as ResumeActivitySection[]).filter(
    (s) => JSON.stringify(parts[s](before ?? EMPTY)) !== JSON.stringify(parts[s](after)),
  );
}

/** Count one edit today for each section. */
export function recordResumeActivity(...sections: ResumeActivitySection[]) {
  const day = localDayKey(new Date(), getTimeZone());
  const upsert = getDb().prepare(
    `INSERT INTO profile_activity (day, section) VALUES (?, ?)
     ON CONFLICT (day, section) DO UPDATE SET
       edits = edits + 1,
       last_changed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  );
  for (const section of sections) upsert.run(day, section);
}

export function recordProfileChanges(before: Profile | null, after: Profile) {
  recordResumeActivity(...changedSections(before, after));
}

export type ResumeActivity = { day: string; section: ResumeActivitySection; edits: number };

/** Every recorded day and section, oldest first. */
export function listResumeActivity(): ResumeActivity[] {
  const rows = getDb()
    .prepare("SELECT day, section, edits FROM profile_activity ORDER BY day, section")
    .all() as ResumeActivity[];
  return rows.map(({ day, section, edits }) => ({ day, section, edits }));
}
