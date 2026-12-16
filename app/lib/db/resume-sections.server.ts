import { transaction } from "./client.server";
import { carryRoleNotes, customFieldsFromForm, getProfile, notesOf, saveProfile, type Education, type Experience, type Profile, type Project } from "./profile.server";
import { optionalString, requireString, ValidationError } from "./validate.server";
import { MAX_BULLET, MAX_BULLET_NOTE, MAX_PROJECT_DESCRIPTION, MAX_SKILLS_LABEL } from "../resume-limits";
import { formatMonth, isPresent, monthIndex, parseMonth, PRESENT } from "../resume-dates";

// The Work History, Projects and Education pages each edit one list of
// the resume, an entry at a time. Entries have no ids: they're found by
// their place in the list, which the page posts back.

export type ResumeSection = "experience" | "projects" | "education";


type Entries = {
  experience: Experience;
  projects: Project;
  education: Education;
};

const opt = (value: FormDataEntryValue | null, field: string, max?: number) =>
  optionalString(typeof value === "string" ? value : undefined, field, max) ?? undefined;

const req = (value: FormDataEntryValue | null, field: string, max?: number) =>
  requireString(typeof value === "string" ? value : undefined, field, max);

/** "React, Node.js" → ["React", "Node.js"]. */
function commaList(value: FormDataEntryValue | null): string[] {
  return String(value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * A role's start and end as the resume skill writes them: "Mar 2021", and
 * "Present" for a current role. The forms pick months from a grid, so this
 * mostly turns away hand-made requests; it also tidies near misses ("March 2021").
 */
function roleDates(startValue: FormDataEntryValue | null, endValue: FormDataEntryValue | null) {
  const start = parseMonth(typeof startValue === "string" ? startValue : null);
  if (!start) throw new ValidationError('Pick the month you started, like "Mar 2021".');
  if (isPresent(typeof endValue === "string" ? endValue : null)) return { start: formatMonth(start), end: PRESENT };
  const end = parseMonth(typeof endValue === "string" ? endValue : null);
  if (!end) throw new ValidationError('Pick the month you left, like "June 2024", or tick "I work here now".');
  if (monthIndex(end) < monthIndex(start)) throw new ValidationError("The end month is before the start month.");
  return { start: formatMonth(start), end: formatMonth(end) };
}

/** Read one entry of a section from the page's form. */
const parsers: { [S in ResumeSection]: (form: FormData) => Entries[S] } = {
  experience: (form) => ({
    title: req(form.get("title"), "Title", 200),
    company: req(form.get("company"), "Company", 200),
    location: opt(form.get("location"), "Location", 200),
    ...roleDates(form.get("start"), form.get("end")),
    bullets: form
      .getAll("bullet")
      .map((b) => String(b).replace(/^[•\-*]\s*/, "").trim())
      .filter(Boolean)
      .map((b, i) => requireString(b, `Bullet ${i + 1}`, MAX_BULLET)),
    technologies: commaList(form.get("technologies")),
    skillsLabel: opt(form.get("skillsLabel"), "Highlighted skill group name", MAX_SKILLS_LABEL),
    customFields: customFieldsFromForm(form),
  }),
  projects: (form) => ({
    name: req(form.get("name"), "Name", 200),
    url: opt(form.get("url"), "Link", 2000),
    description: projectDescription(form.get("description")),
    technologies: commaList(form.get("technologies")),
    customFields: customFieldsFromForm(form),
  }),
  education: (form) => ({
    institution: req(form.get("institution"), "School", 200),
    degree: opt(form.get("degree"), "Degree", 200),
    location: opt(form.get("location"), "Location", 200),
    date: graduation(form.get("date"), form.get("expected") === "on"),
    gpa: opt(form.get("gpa"), "GPA", 20),
    honors: opt(form.get("honors"), "Honors", 200),
    minor: opt(form.get("minor"), "Minor", 200),
    coursework: (() => {
      const courses = commaList(form.get("coursework"));
      return courses.length ? courses.map((c, i) => requireString(c, `Course ${i + 1}`, 200)) : undefined;
    })(),
    customFields: customFieldsFromForm(form),
  }),
};

/**
 * A school's graduation date: "May 2015", or "Expected May 2027" when the
 * form says the user is still studying (ticking it twice doesn't add it twice).
 */
function graduation(value: FormDataEntryValue | null, expected: boolean): string | undefined {
  const date = opt(value, "Date", 100);
  if (!expected || !date) return date;
  return /^expected\b/i.test(date) ? date : `Expected ${date}`;
}

/** A project's one-line description: line breaks become spaces. Empty clears it. */
function projectDescription(value: FormDataEntryValue | null): string | undefined {
  return opt(typeof value === "string" ? value.replace(/\s*\n\s*/g, " ") : value, "Description", MAX_PROJECT_DESCRIPTION);
}

function list<S extends ResumeSection>(profile: Profile, section: S): Entries[S][] {
  if (section === "education") profile.education ??= [];
  return profile[section] as Entries[S][];
}

/** Change one list of the profile in a transaction. */
function editSection<S extends ResumeSection>(section: S, change: (entries: Entries[S][]) => void) {
  transaction(() => {
    const profile = getProfile();
    if (!profile) throw new ValidationError("Set up your resume first.");
    change(list(profile, section));
    // Adding a project brings a removed Projects section back.
    if (section === "projects" && profile.projects.length > 0 && profile.projectsSection === "removed") delete profile.projectsSection;
    saveProfile(profile);
  });
}

function parseIndex(value: unknown, length: number): number {
  const index = Number(value);
  if (value === null || value === "" || !Number.isInteger(index) || index < 0 || index >= length) {
    throw new ValidationError("That entry isn't there any more. Reload the page and try again.");
  }
  return index;
}

/**
 * Where a new role goes when the form has position=date: before the first role
 * that ended earlier (or ended the same month and started earlier), so the
 * list stays most recent first. Current roles ("Present") count as ending
 * now. Roles whose dates can't be read are passed over. At the end when none
 * is older.
 */
function placeByDate(roles: Experience[], role: Experience): number {
  const key = (r: Experience) => {
    const start = parseMonth(r.start);
    const end = isPresent(r.end) ? null : parseMonth(r.end);
    if (start === null || (end === null && !isPresent(r.end))) return null;
    return { end: end === null ? Infinity : monthIndex(end), start: monthIndex(start) };
  };
  const mine = key(role);
  if (!mine) return roles.length;
  const at = roles.findIndex((r) => {
    const theirs = key(r);
    return theirs !== null && (theirs.end < mine.end || (theirs.end === mine.end && theirs.start < mine.start));
  });
  return at === -1 ? roles.length : at;
}

/**
 * Replace the entry at `index`, or add one when `index` is "new": at the end,
 * at the top when the form has position=first, or (roles only) by its dates
 * with position=date.
 */
export function saveEntry(section: ResumeSection, index: unknown, form: FormData): void {
  const entry = parsers[section](form);
  editSection(section, (entries) => {
    const at = index === "new" ? undefined : parseIndex(index, entries.length);
    const position = form.get("position");
    if (at === undefined && position === "first") entries.unshift(entry);
    else if (at === undefined && position === "date" && section === "experience") {
      const roles = entries as Experience[];
      roles.splice(placeByDate(roles, entry as Experience), 0, entry as Experience);
    }
    else if (at === undefined) entries.push(entry);
    // The role form doesn't send bullet notes: keep the ones on bullets it kept.
    else if (section === "experience") entries[at] = carryRoleNotes(entries[at] as Experience, entry as Experience) as Entries[typeof section];
    else entries[at] = entry;
  });
}

/** Replace a project's description in place, from the Projects page. Empty clears it. */
export function editProjectDescription(index: unknown, description: FormDataEntryValue | null): void {
  const text = projectDescription(description);
  editSection("projects", (projects) => {
    const project = projects[parseIndex(index, projects.length)];
    if (text) project.description = text;
    else delete project.description;
  });
}

export function removeEntry(section: ResumeSection, index: unknown): void {
  editSection(section, (entries) => {
    entries.splice(parseIndex(index, entries.length), 1);
  });
}

export function moveEntry(section: ResumeSection, index: unknown, direction: unknown): void {
  if (direction !== "up" && direction !== "down") throw new ValidationError('Direction must be "up" or "down".');
  editSection(section, (entries) => {
    const from = parseIndex(index, entries.length);
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= entries.length) return;
    [entries[from], entries[to]] = [entries[to], entries[from]];
  });
}

// One role's bullets, edited a bullet at a time from the Experience page's
// bullets table. Like entries, bullets have no ids: they're found by their
// place in the role.

/**
 * Change one role's bullets in a transaction. `change` gets the bullets and
 * their notes as one list, so a bullet's note moves and goes with it.
 */
function editBullets(roleIndex: unknown, change: (bullets: { text: string; note: string }[]) => void) {
  editSection("experience", (roles) => {
    const role = roles[parseIndex(roleIndex, roles.length)];
    const notes = notesOf(role);
    const bullets = role.bullets.map((text, i) => ({ text, note: notes[i] }));
    change(bullets);
    role.bullets = bullets.map((b) => b.text);
    if (bullets.some((b) => b.note)) role.bulletNotes = bullets.map((b) => b.note);
    else delete role.bulletNotes;
  });
}

function parseBulletIndex(value: unknown, length: number): number {
  const index = Number(value);
  if (value === null || value === "" || !Number.isInteger(index) || index < 0 || index >= length) {
    throw new ValidationError("That bullet isn't there any more. Reload the page and try again.");
  }
  return index;
}

/** A bullet's text, without a pasted leading "•", "-" or "*". */
function bulletText(value: unknown): string {
  return requireString(typeof value === "string" ? value.replace(/^[•\-*]\s*/, "") : value, "Bullet", MAX_BULLET);
}

/** Add a bullet to the end of a role. */
export function addBullet(roleIndex: unknown, text: unknown): void {
  const bullet = bulletText(text);
  editBullets(roleIndex, (bullets) => {
    bullets.push({ text: bullet, note: "" });
  });
}

/** Replace a role's bullet with new text. Its context stays. */
export function editBullet(roleIndex: unknown, bulletIndex: unknown, text: unknown): void {
  const bullet = bulletText(text);
  editBullets(roleIndex, (bullets) => {
    bullets[parseBulletIndex(bulletIndex, bullets.length)].text = bullet;
  });
}

/** Save the private context on a role's bullet; empty clears it. */
export function saveBulletNote(roleIndex: unknown, bulletIndex: unknown, note: unknown): void {
  if (note !== null && note !== undefined && typeof note !== "string") throw new ValidationError("Context must be text.");
  const text = (note ?? "").trim();
  if (text.length > MAX_BULLET_NOTE) throw new ValidationError(`Context must be at most ${MAX_BULLET_NOTE} characters.`);
  editBullets(roleIndex, (bullets) => {
    bullets[parseBulletIndex(bulletIndex, bullets.length)].note = text;
  });
}

export function removeBullet(roleIndex: unknown, bulletIndex: unknown): void {
  editBullets(roleIndex, (bullets) => {
    bullets.splice(parseBulletIndex(bulletIndex, bullets.length), 1);
  });
}

/** Move a bullet one place up or down. */
export function moveBullet(roleIndex: unknown, bulletIndex: unknown, direction: unknown): void {
  if (direction !== "up" && direction !== "down") throw new ValidationError('Direction must be "up" or "down".');
  editBullets(roleIndex, (bullets) => {
    const from = parseBulletIndex(bulletIndex, bullets.length);
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= bullets.length) return;
    [bullets[from], bullets[to]] = [bullets[to], bullets[from]];
  });
}

/** Move a bullet to `position` in its role (where it ends up, counted from 0). */
export function moveBulletTo(roleIndex: unknown, bulletIndex: unknown, position: unknown): void {
  const to = Number(position);
  if (!Number.isInteger(to) || to < 0) throw new ValidationError("Position must be a whole number from 0.");
  editBullets(roleIndex, (bullets) => {
    const [moved] = bullets.splice(parseBulletIndex(bulletIndex, bullets.length), 1);
    bullets.splice(Math.min(to, bullets.length), 0, moved);
  });
}
