import { transaction } from "./client.server";
import {
  customFieldsFromForm,
  customSectionTitle,
  getProfile,
  newSectionId,
  oneLine,
  saveProfile,
  type CustomEntry,
  type CustomSection,
  type Profile,
} from "./profile.server";
import { optionalString, requireString, ValidationError } from "./validate.server";
import { MAX_CUSTOM_SECTIONS, MAX_PROJECT_DESCRIPTION } from "../resume-limits";

// Sections the user adds to their resume (Certifications, Volunteering...),
// each edited on its own page (/sections/<id>). Entries have no ids: like the
// built-in sections' entries, they're found by their place in the section.

export function getCustomSection(profile: Profile | null, id: string): CustomSection | undefined {
  return profile?.customSections?.find((s) => s.id === id);
}

/** Change the custom sections in a transaction. */
function editSections(change: (sections: CustomSection[]) => void) {
  transaction(() => {
    const profile = getProfile();
    if (!profile) throw new ValidationError("Set up your resume first.");
    profile.customSections ??= [];
    change(profile.customSections);
    saveProfile(profile);
  });
}

/** Change one custom section's entries in a transaction. */
function editEntries(id: unknown, change: (entries: CustomEntry[]) => void) {
  editSections((sections) => {
    const section = sections.find((s) => s.id === id);
    if (!section) throw new ValidationError("That section isn't there any more. Reload the page and try again.");
    change(section.entries);
  });
}

function parseIndex(value: unknown, length: number): number {
  const index = Number(value);
  if (value === null || value === "" || !Number.isInteger(index) || index < 0 || index >= length) {
    throw new ValidationError("That entry isn't there any more. Reload the page and try again.");
  }
  return index;
}

const opt = (value: unknown, field: string, max: number) => optionalString(value, field, max) ?? undefined;

/**
 * An entry from its form: its name (posted as `title`) and one-line
 * description, and whichever optional fields the form has. A field left out
 * of the form is cleared.
 */
function parseEntry(form: FormData): CustomEntry {
  const technologies = String(form.get("technologies") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s, i) => requireString(s, `Technology ${i + 1}`, 200));
  return {
    title: requireString(form.get("title"), "Name", 200),
    subtitle: opt(form.get("subtitle"), "Subtitle", 200),
    date: opt(form.get("date"), "Date", 100),
    description: opt(oneLine(form.get("description")), "Description", MAX_PROJECT_DESCRIPTION),
    location: opt(form.get("location"), "Location", 200),
    url: opt(form.get("url"), "Link", 2000),
    technologies: technologies.length ? technologies : undefined,
    customFields: customFieldsFromForm(form),
  };
}

/** Add an empty section at the end. Returns its id, for its page. */
export function addCustomSection(title: unknown): string {
  const name = customSectionTitle(title);
  let id = "";
  editSections((sections) => {
    if (sections.length >= MAX_CUSTOM_SECTIONS) {
      throw new ValidationError(`You can add at most ${MAX_CUSTOM_SECTIONS} sections of your own.`);
    }
    if (sections.some((s) => s.title.toLowerCase() === name.toLowerCase())) {
      throw new ValidationError(`There's already a section called ${name}.`);
    }
    id = newSectionId(name, sections.map((s) => s.id));
    sections.push({ id, title: name, entries: [] });
  });
  return id;
}

/** Rename a section. Its id (and so its page) stays. */
export function renameCustomSection(id: unknown, title: unknown): void {
  const name = customSectionTitle(title);
  editSections((sections) => {
    const section = sections.find((s) => s.id === id);
    if (!section) throw new ValidationError("That section isn't there any more. Reload the page and try again.");
    if (sections.some((s) => s !== section && s.title.toLowerCase() === name.toLowerCase())) {
      throw new ValidationError(`There's already a section called ${name}.`);
    }
    section.title = name;
  });
}

/** Delete a section and its entries. */
export function removeCustomSection(id: unknown): void {
  editSections((sections) => {
    const at = sections.findIndex((s) => s.id === id);
    if (at !== -1) sections.splice(at, 1);
  });
}

/**
 * Replace the entry at `index`, or add one when `index` is "new": at the end,
 * or at the top when the form has position=first.
 */
export function saveCustomEntry(id: unknown, index: unknown, form: FormData): void {
  const entry = parseEntry(form);
  editEntries(id, (entries) => {
    if (index === "new" && form.get("position") === "first") entries.unshift(entry);
    else if (index === "new") entries.push(entry);
    else entries[parseIndex(index, entries.length)] = entry;
  });
}

export function removeCustomEntry(id: unknown, index: unknown): void {
  editEntries(id, (entries) => {
    entries.splice(parseIndex(index, entries.length), 1);
  });
}

/** Move an entry one place up or down. */
export function moveCustomEntry(id: unknown, index: unknown, direction: unknown): void {
  if (direction !== "up" && direction !== "down") throw new ValidationError('Direction must be "up" or "down".');
  editEntries(id, (entries) => {
    const from = parseIndex(index, entries.length);
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= entries.length) return;
    [entries[from], entries[to]] = [entries[to], entries[from]];
  });
}

/**
 * Show or hide a custom section on the resume. Hiding one with no entries
 * removes it instead: there's nothing to keep. Returns what happened.
 */
export function setCustomSectionHidden(id: unknown, hidden: boolean): "shown" | "hidden" | "removed" {
  let result: "shown" | "hidden" | "removed" = hidden ? "hidden" : "shown";
  editSections((sections) => {
    const at = sections.findIndex((s) => s.id === id);
    if (at === -1) throw new ValidationError("That section isn't there any more. Reload the page and try again.");
    const section = sections[at];
    if (hidden && section.entries.length === 0) {
      sections.splice(at, 1);
      result = "removed";
    } else if (hidden) section.hidden = true;
    else delete section.hidden;
  });
  return result;
}

/** Change the profile in a transaction. */
function editProfile(change: (profile: Profile) => void) {
  transaction(() => {
    const profile = getProfile();
    if (!profile) throw new ValidationError("Set up your resume first.");
    change(profile);
    saveProfile(profile);
  });
}

/**
 * Show or hide the Projects section on the resume. Hiding it with no projects
 * removes it from the Resume page and the sidebar instead. Returns what happened.
 */
export function setProjectsHidden(hidden: boolean): "shown" | "hidden" | "removed" {
  let result: "shown" | "hidden" | "removed" = hidden ? "hidden" : "shown";
  editProfile((profile) => {
    if (hidden && profile.projects.length === 0) {
      profile.projectsSection = "removed";
      result = "removed";
    } else if (hidden) profile.projectsSection = "hidden";
    else delete profile.projectsSection;
  });
  return result;
}

/** Delete every project and take the section off the Resume page and the sidebar. */
export function removeProjectsSection(): void {
  editProfile((profile) => {
    profile.projects = [];
    profile.projectsSection = "removed";
  });
}

/** Bring back a removed Projects section, shown and empty (or with what it has). */
export function restoreProjectsSection(): void {
  editProfile((profile) => {
    if (profile.projectsSection === "removed") delete profile.projectsSection;
  });
}
