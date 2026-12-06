import { transaction } from "./client.server";
import { getProfile, saveProfile, type Education, type Experience, type Profile, type Project } from "./profile.server";
import { optionalString, requireString, ValidationError } from "./validate.server";
import { MAX_BULLET, MAX_SKILLS_LABEL } from "../resume-limits";
import { formatMonth, isPresent, monthIndex, parseMonth, PRESENT } from "../resume-dates";

// The Experience, Projects, Education and Languages pages each edit one list of
// the resume, an entry at a time. Entries have no ids: they're found by
// their place in the list, which the page posts back.

export type ResumeSection = "experience" | "projects" | "education" | "languages";


type Entries = {
  experience: Experience;
  projects: Project;
  education: Education;
  languages: string;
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
  }),
  projects: (form) => ({
    name: req(form.get("name"), "Name", 200),
    url: opt(form.get("url"), "Link", 2000),
    description: opt(form.get("description"), "Description", 2000),
    technologies: commaList(form.get("technologies")),
  }),
  education: (form) => ({
    institution: req(form.get("institution"), "School", 200),
    degree: opt(form.get("degree"), "Degree", 200),
    location: opt(form.get("location"), "Location", 200),
    date: opt(form.get("date"), "Date", 100),
  }),
  languages: (form) => req(form.get("language"), "Language", 200),
};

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

/** Throws if another language in the list has the same name. */
function checkLanguage(languages: string[], language: string, except?: number) {
  const lower = language.toLowerCase();
  if (languages.some((l, i) => i !== except && l.toLowerCase() === lower)) {
    throw new ValidationError(`${language} is already on your list.`);
  }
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
    if (section === "languages") checkLanguage(entries as string[], entry as string, at);
    const position = form.get("position");
    if (at === undefined && position === "first") entries.unshift(entry);
    else if (at === undefined && position === "date" && section === "experience") {
      const roles = entries as Experience[];
      roles.splice(placeByDate(roles, entry as Experience), 0, entry as Experience);
    }
    else if (at === undefined) entries.push(entry);
    else entries[at] = entry;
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
