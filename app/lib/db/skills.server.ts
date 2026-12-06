import { getDb, transaction } from "./client.server";
import { recordResumeActivity } from "./activity.server";
import { getProfile, saveProfile, type SkillGroup } from "./profile.server";
import { optionalString, requireString, ValidationError } from "./validate.server";
import { MAX_SKILL_EXPLANATION, SKILL_RATINGS, type SkillRating } from "../skill-ratings";

export type SkillKind = "group" | "skill";

/** The user's own rating and explanation of a skill or skill group. */
export type SkillNote = { rating: SkillRating | null; explanation: string | null };

/** A skill group from the profile, with the notes on it and on each of its skills. */
export type RatedSkillGroup = SkillNote & {
  label: string;
  items: Array<SkillNote & { name: string }>;
};

type Row = { kind: SkillKind; name: string; rating: number | null; explanation: string | null };

const EMPTY: SkillNote = { rating: null, explanation: null };
// Notes are keyed case-insensitively, like the table's COLLATE NOCASE.
const key = (kind: SkillKind, name: string) => `${kind}:${name.toLowerCase()}`;

/**
 * The profile's skill groups, in the profile's order, each with its notes.
 * Notes for skills no longer in the profile are kept (renaming a skill back
 * finds them) but not listed.
 */
export function listRatedSkills(): RatedSkillGroup[] {
  const rows = getDb().prepare("SELECT kind, name, rating, explanation FROM skill_notes").all() as Row[];
  const notes = new Map(
    rows.map((r) => [key(r.kind, r.name), { rating: r.rating as SkillRating | null, explanation: r.explanation }]),
  );
  return (getProfile()?.skills ?? []).map((group) => ({
    label: group.label,
    ...(notes.get(key("group", group.label)) ?? EMPTY),
    items: group.items.map((name) => ({ name, ...(notes.get(key("skill", name)) ?? EMPTY) })),
  }));
}

function parseKind(value: unknown): SkillKind {
  if (value === "group" || value === "skill") return value;
  throw new ValidationError('Kind must be "group" or "skill".');
}

function parseRating(value: unknown): SkillRating | null {
  if (value === null || value === "" || value === "0" || value === 0) return null;
  const n = Number(value);
  if (SKILL_RATINGS.includes(n as SkillRating)) return n as SkillRating;
  throw new ValidationError("Rating must be a whole number from 1 to 5.");
}

/** Throws unless the profile has a group with this label, or a skill with this name. */
function requireInProfile(kind: SkillKind, name: string) {
  const groups = getProfile()?.skills ?? [];
  const lower = name.toLowerCase();
  const found =
    kind === "group"
      ? groups.some((g) => g.label.toLowerCase() === lower)
      : groups.some((g) => g.items.some((s) => s.toLowerCase() === lower));
  if (!found) {
    throw new ValidationError(
      `Your profile has no skill ${kind === "group" ? "group" : ""} named "${name}". Add it to your resume first.`.replace("  ", " "),
    );
  }
}

/**
 * Change a skill's or group's rating and explanation. Only the fields given
 * change (null clears one); a note left with neither is removed.
 */
export function saveSkillNote(input: {
  kind: unknown;
  name: unknown;
  rating?: unknown;
  explanation?: unknown;
}): SkillNote {
  const kind = parseKind(input.kind);
  const name = requireString(input.name, "Name", 200);
  requireInProfile(kind, name);
  const db = getDb();
  const current = (db
    .prepare("SELECT rating, explanation FROM skill_notes WHERE kind = ? AND name = ?")
    .get(kind, name) as Pick<Row, "rating" | "explanation"> | undefined) ?? { rating: null, explanation: null };

  const note: SkillNote = {
    rating: input.rating === undefined ? (current.rating as SkillRating | null) : parseRating(input.rating),
    explanation:
      input.explanation === undefined
        ? current.explanation
        : optionalString(input.explanation, "Explanation", MAX_SKILL_EXPLANATION),
  };
  if (note.rating === null && note.explanation === null) {
    db.prepare("DELETE FROM skill_notes WHERE kind = ? AND name = ?").run(kind, name);
  } else {
    db.prepare(
      `INSERT INTO skill_notes (kind, name, rating, explanation) VALUES (?, ?, ?, ?)
       ON CONFLICT (kind, name) DO UPDATE SET
         rating = excluded.rating, explanation = excluded.explanation,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    ).run(kind, name, note.rating, note.explanation);
  }
  if (note.rating !== current.rating || note.explanation !== current.explanation) recordResumeActivity("skills");
  return note;
}

// ---------- managing the list ----------
//
// The Skills page owns the skill list: the resume upload fills it once, and
// from then on it's edited here. It's stored as the profile's skill groups,
// so a resume built from the profile has it. Notes follow a skill when it's
// renamed and go when it's removed.

export type MoveDirection = "up" | "down";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Change the profile's skill groups and their notes in one transaction. */
function editSkills(change: (groups: SkillGroup[]) => void) {
  transaction(() => {
    const profile = getProfile();
    if (!profile) throw new ValidationError("Set up your resume first.");
    change(profile.skills);
    saveProfile(profile);
  });
}

function findGroup(groups: SkillGroup[], label: string): SkillGroup {
  const group = groups.find((g) => same(g.label, label));
  if (!group) throw new ValidationError(`There's no skill group named "${label}".`);
  return group;
}

function findSkill(group: SkillGroup, name: string): number {
  const index = group.items.findIndex((s) => same(s, name));
  if (index === -1) throw new ValidationError(`${group.label} has no skill named "${name}".`);
  return index;
}

function parseDirection(value: unknown): MoveDirection {
  if (value === "up" || value === "down") return value;
  throw new ValidationError('Direction must be "up" or "down".');
}

function move<T>(list: T[], index: number, direction: MoveDirection) {
  const to = direction === "up" ? index - 1 : index + 1;
  if (to < 0 || to >= list.length) return;
  [list[index], list[to]] = [list[to], list[index]];
}

/** Whether any group still lists the skill (a name can sit in more than one group). */
const listed = (groups: SkillGroup[], name: string) => groups.some((g) => g.items.some((s) => same(s, name)));

/**
 * Carry a note over to a new name (unless the new name has one already), and
 * drop the old one if nothing uses that name any more.
 */
function renameNote(kind: SkillKind, from: string, to: string, fromStillUsed: boolean) {
  const db = getDb();
  if (same(from, to)) return; // Only the capitals changed: the key is case-insensitive.
  db.prepare(
    `INSERT INTO skill_notes (kind, name, rating, explanation)
     SELECT kind, ?, rating, explanation FROM skill_notes WHERE kind = ? AND name = ?
     ON CONFLICT (kind, name) DO NOTHING`,
  ).run(to, kind, from);
  if (!fromStillUsed) deleteNote(kind, from);
}

function deleteNote(kind: SkillKind, name: string) {
  getDb().prepare("DELETE FROM skill_notes WHERE kind = ? AND name = ?").run(kind, name);
}

export function addSkillGroup(label: unknown): void {
  const name = requireString(label, "Group name", 200);
  editSkills((groups) => {
    if (groups.some((g) => same(g.label, name))) throw new ValidationError(`There's already a group named "${name}".`);
    groups.push({ label: name, items: [] });
  });
}

export function renameSkillGroup(label: unknown, newLabel: unknown): void {
  const from = requireString(label, "Group", 200);
  const to = requireString(newLabel, "Group name", 200);
  editSkills((groups) => {
    const group = findGroup(groups, from);
    if (groups.some((g) => g !== group && same(g.label, to))) throw new ValidationError(`There's already a group named "${to}".`);
    renameNote("group", group.label, to, false);
    group.label = to;
  });
}

/** Remove a group and its skills, with their notes (unless another group lists the skill too). */
export function removeSkillGroup(label: unknown): void {
  const name = requireString(label, "Group", 200);
  editSkills((groups) => {
    const group = findGroup(groups, name);
    groups.splice(groups.indexOf(group), 1);
    deleteNote("group", group.label);
    for (const skill of group.items) if (!listed(groups, skill)) deleteNote("skill", skill);
  });
}

export function moveSkillGroup(label: unknown, direction: unknown): void {
  const name = requireString(label, "Group", 200);
  const dir = parseDirection(direction);
  editSkills((groups) => move(groups, groups.indexOf(findGroup(groups, name)), dir));
}

/** Move a group to a position (0-based) in the list, as dragging it there does. */
export function moveSkillGroupTo(label: unknown, position: unknown): void {
  const name = requireString(label, "Group", 200);
  const to = Number(position);
  if (!Number.isInteger(to) || to < 0) throw new ValidationError("Position must be a whole number from 0.");
  editSkills((groups) => {
    const [moved] = groups.splice(groups.indexOf(findGroup(groups, name)), 1);
    groups.splice(Math.min(to, groups.length), 0, moved);
  });
}

/** Move a skill to a position (0-based) in its group, as dragging it there does. */
export function moveSkillTo(groupLabel: unknown, skill: unknown, position: unknown): void {
  const label = requireString(groupLabel, "Group", 200);
  const name = requireString(skill, "Skill", 200);
  const to = Number(position);
  if (!Number.isInteger(to) || to < 0) throw new ValidationError("Position must be a whole number from 0.");
  editSkills((groups) => {
    const group = findGroup(groups, label);
    const [moved] = group.items.splice(findSkill(group, name), 1);
    group.items.splice(Math.min(to, group.items.length), 0, moved);
  });
}

export function addSkillToGroup(groupLabel: unknown, skill: unknown): void {
  const label = requireString(groupLabel, "Group", 200);
  const name = requireString(skill, "Skill", 200);
  editSkills((groups) => {
    const group = findGroup(groups, label);
    if (group.items.some((s) => same(s, name))) throw new ValidationError(`"${name}" is already in ${group.label}.`);
    group.items.push(name);
  });
}

export function renameSkill(groupLabel: unknown, skill: unknown, newName: unknown): void {
  const label = requireString(groupLabel, "Group", 200);
  const from = requireString(skill, "Skill", 200);
  const to = requireString(newName, "Skill name", 200);
  editSkills((groups) => {
    const group = findGroup(groups, label);
    const index = findSkill(group, from);
    if (group.items.some((s, i) => i !== index && same(s, to))) throw new ValidationError(`"${to}" is already in ${group.label}.`);
    const old = group.items[index];
    group.items[index] = to;
    renameNote("skill", old, to, listed(groups, old));
  });
}

export function removeSkill(groupLabel: unknown, skill: unknown): void {
  const label = requireString(groupLabel, "Group", 200);
  const name = requireString(skill, "Skill", 200);
  editSkills((groups) => {
    const group = findGroup(groups, label);
    const [removed] = group.items.splice(findSkill(group, name), 1);
    if (!listed(groups, removed)) deleteNote("skill", removed);
  });
}

export function moveSkill(groupLabel: unknown, skill: unknown, direction: unknown): void {
  const label = requireString(groupLabel, "Group", 200);
  const name = requireString(skill, "Skill", 200);
  const dir = parseDirection(direction);
  editSkills((groups) => {
    const group = findGroup(groups, label);
    move(group.items, findSkill(group, name), dir);
  });
}
