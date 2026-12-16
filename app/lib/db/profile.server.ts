import { getDb } from "./client.server";
import { recordProfileChanges } from "./activity.server";
import {
  isRecord,
  optionalString,
  requireString,
  stringArray,
  ValidationError,
} from "./validate.server";
import {
  BUILT_IN_SECTIONS,
  MAX_BULLET_NOTE,
  MAX_CUSTOM_FIELD_LABEL,
  MAX_CUSTOM_FIELD_VALUE,
  MAX_CUSTOM_FIELDS,
  MAX_CUSTOM_SECTIONS,
  MAX_PROJECT_DESCRIPTION,
  MAX_SECTION_TITLE,
  MAX_SKILLS_LABEL,
} from "../resume-limits";

export type SkillGroup = { label: string; items: string[] };
/**
 * A field the user named themselves, for something the form has no field
 * for: { label: "Repository", value: "github.com/you/project" }. Printed on the
 * resume as "Repository: github.com/you/project" (the contact details print
 * the value alone, like the others in that line).
 */
export type CustomField = { label: string; value: string };
export type Experience = {
  company: string;
  title: string;
  /** e.g. "Los Angeles, CA (Remote)" */
  location?: string;
  start?: string;
  end?: string;
  bullets: string[];
  /**
   * The user's private context on each bullet, by place: bulletNotes[i] is
   * about bullets[i], "" for none. Never printed on a resume; Claude reads it
   * (get_profile) as facts from the user when writing bullets. Left out when
   * no bullet has any.
   */
  bulletNotes?: string[];
  /** The role's highlighted skills: the "Technologies:" line under the role. */
  technologies?: string[];
  /** That line's heading, "Technologies" when unset (see skillsLabel in resume-limits.ts). */
  skillsLabel?: string;
  /** Fields the user named themselves. Left out when there are none. */
  customFields?: CustomField[];
};
export type Project = {
  name: string;
  description?: string;
  url?: string;
  technologies?: string[];
  /** Fields the user named themselves ("Repository"). Left out when there are none. */
  customFields?: CustomField[];
};
/**
 * One entry of a section the user added (Certifications, Awards,
 * Volunteering...): a title, and optionally a subtitle (the issuer or
 * organization), a date and a one-line description.
 */
/**
 * An entry of a custom section. `title` (shown as its name) and `description`
 * are every entry's fields; the rest are optional, added per entry.
 */
export type CustomEntry = {
  title: string;
  subtitle?: string;
  date?: string;
  description?: string;
  location?: string;
  /** A link to it: a credential, a publication, a talk's recording. */
  url?: string;
  technologies?: string[];
  /** Fields the user named themselves. Left out when there are none. */
  customFields?: CustomField[];
};
/**
 * A section of the user's own, printed after Projects. `id` is made from its
 * first title ("certifications") and stays when it's renamed: it's the
 * section's page, /sections/<id>.
 */
export type CustomSection = {
  id: string;
  title: string;
  entries: CustomEntry[];
  /** Left off the resume, its entries kept. Left out when shown. */
  hidden?: boolean;
};
export type Education = {
  institution: string;
  degree?: string;
  location?: string;
  /** Graduation date only, e.g. "May 2015", or "Expected May 2027" while still studying. */
  date?: string;
  /** As the user writes it, e.g. "3.8/4.0". */
  gpa?: string;
  /** e.g. "Magna cum laude, Dean's List". */
  honors?: string;
  /** The minor's field alone: "Mathematics". */
  minor?: string;
  /** Relevant courses, one per item. */
  coursework?: string[];
  /** Fields the user named themselves. Left out when there are none. */
  customFields?: CustomField[];
};

/** Your resume: everything Anvil tailors from. */
export type Profile = {
  name: string;
  headline?: string;
  location?: string;
  email?: string;
  website?: string;
  linkedin?: string;
  github?: string;
  /** Contact details the user named themselves ("Phone", "Portfolio"). Left out when there are none. */
  customFields?: CustomField[];
  summary?: string;
  skills: SkillGroup[];
  experience: Experience[];
  projects: Project[];
  /** Optional because profiles saved before it existed don't have it. */
  education?: Education[];
  /** Sections the user added. Optional because profiles saved before they existed don't have them. */
  customSections?: CustomSection[];
  /**
   * The Projects section, when it isn't shown: "hidden" leaves it off the
   * resume and keeps the projects; "removed" takes it off the Resume page and
   * the sidebar too (it has no projects then), until it's added back.
   */
  projectsSection?: "hidden" | "removed";
};

function list<T>(value: unknown, field: string, parse: (item: unknown, field: string) => T): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new ValidationError(`${field} must be a list.`);
  return value.map((item, i) => parse(item, `${field}[${i}]`));
}

function record(value: unknown, field: string): Record<string, unknown> {
  if (!isRecord(value)) throw new ValidationError(`${field} must be an object.`);
  return value;
}

/** A list of short items (a school's courses, an entry's technologies), trimmed, or undefined when empty (so it isn't stored). */
function courseList(courses: string[]): string[] | undefined {
  const list = courses.map((c) => c.trim()).filter(Boolean);
  return list.length ? list : undefined;
}

function opt(value: unknown, field: string, max?: number): string | undefined {
  return optionalString(value, field, max) ?? undefined;
}

/** A role's bullet notes, one per bullet ("" for none), or undefined when there are none. */
function bulletNotes(value: unknown, count: number, field: string): string[] | undefined {
  const notes = stringArray(value, field).map((note, i) => {
    if (note.length > MAX_BULLET_NOTE) throw new ValidationError(`${field}[${i}] must be at most ${MAX_BULLET_NOTE} characters.`);
    return note.trim();
  });
  const aligned = Array.from({ length: count }, (_, i) => notes[i] ?? "");
  return aligned.some(Boolean) ? aligned : undefined;
}

/** A role's bullet notes, one per bullet ("" for none). */
export function notesOf(role: Experience): string[] {
  return role.bullets.map((_, i) => role.bulletNotes?.[i] ?? "");
}

/**
 * Gives `next` (a role saved from somewhere that doesn't send notes: the role
 * form, Claude's update_profile) the notes `before` had on the same bullets.
 * A bullet with the same text keeps its note, wherever it moved. Then, if as
 * many old bullets as new ones are left unmatched (some were reworded), they
 * pair up in order; otherwise the reworded ones start without a note.
 */
export function carryRoleNotes(before: Experience | undefined, next: Experience): Experience {
  if (!before?.bulletNotes) return next;
  const old = notesOf(before);
  const used = new Set<number>();
  const notes: (string | null)[] = next.bullets.map((bullet) => {
    const i = before.bullets.findIndex((b, j) => !used.has(j) && b.trim() === bullet.trim());
    if (i === -1) return null;
    used.add(i);
    return old[i];
  });
  const oldLeft = before.bullets.map((_, i) => i).filter((i) => !used.has(i));
  const newLeft = notes.map((n, i) => (n === null ? i : -1)).filter((i) => i !== -1);
  if (oldLeft.length === newLeft.length) newLeft.forEach((i, k) => (notes[i] = old[oldLeft[k]]));
  const carried = notes.map((n) => n ?? "");
  return { ...next, bulletNotes: carried.some(Boolean) ? carried : undefined };
}

/**
 * The same for a whole profile Claude sent, which has no notes: each role
 * keeps those of the saved role with the same title and company (or, failing
 * that, at the same place when the count of roles is unchanged).
 */
export function carryBulletNotes(next: Profile, before: Profile | null): Profile {
  if (!before) return next;
  const same = (a: Experience, b: Experience) =>
    a.title.trim().toLowerCase() === b.title.trim().toLowerCase() && a.company.trim().toLowerCase() === b.company.trim().toLowerCase();
  const sameCount = before.experience.length === next.experience.length;
  return {
    ...next,
    experience: next.experience.map((role, i) =>
      carryRoleNotes(before.experience.find((r) => same(r, role)) ?? (sameCount ? before.experience[i] : undefined), role),
    ),
  };
}

/**
 * Claude may send a profile without the custom fields get_profile gave it.
 * Wherever `sent` (the input as Claude sent it) has no customFields key, the
 * entry keeps the user's saved ones: the contact details', and each role's,
 * project's, school's and custom entry's, matched by its name in the saved
 * profile. An empty list Claude sends still clears them.
 */
export function carryCustomFields(sent: unknown, next: Profile, before: Profile | null): Profile {
  if (!before || !isRecord(sent)) return next;
  const has = (raw: unknown) => isRecord(raw) && raw.customFields !== undefined;
  const key = (...parts: (string | undefined)[]) => parts.map((p) => (p ?? "").trim().toLowerCase()).join("|");
  const carry = <T extends { customFields?: CustomField[] }>(
    entries: T[] | undefined,
    raws: unknown,
    saved: T[] | undefined,
    keyOf: (entry: T) => string,
  ): T[] | undefined => {
    if (!entries) return entries;
    const old = new Map((saved ?? []).filter((e) => e.customFields).map((e) => [keyOf(e), e.customFields]));
    return entries.map((entry, i) => {
      if (has(Array.isArray(raws) ? raws[i] : undefined)) return entry;
      const fields = old.get(keyOf(entry));
      return fields ? { ...entry, customFields: fields } : entry;
    });
  };
  const rawSections = Array.isArray(sent.customSections) ? sent.customSections : [];
  return {
    ...next,
    ...(!has(sent) && before.customFields && { customFields: before.customFields }),
    experience: carry(next.experience, sent.experience, before.experience, (e) => key(e.title, e.company)) ?? [],
    projects: carry(next.projects, sent.projects, before.projects, (p) => key(p.name)) ?? [],
    education: carry(next.education, sent.education, before.education, (e) => key(e.institution, e.degree)),
    customSections: next.customSections?.map((section, i) => {
      const saved = before.customSections?.find((s) => key(s.title) === key(section.title));
      const raw = rawSections[i];
      return {
        ...section,
        entries: carry(section.entries, isRecord(raw) ? raw.entries : undefined, saved?.entries, (e) => key(e.title)) ?? [],
      };
    }),
  };
}

/** A custom section's heading: required, short, and not one the resume already has. */
export function customSectionTitle(value: unknown, field = "Section name"): string {
  const title = requireString(value, field, MAX_SECTION_TITLE);
  if (BUILT_IN_SECTIONS.some((b) => b.toLowerCase() === title.toLowerCase())) {
    throw new ValidationError(`Your resume already has a ${title} section.`);
  }
  return title;
}

/** A custom field's label and value, checked: both required, short, on one line. */
function customField(label: unknown, value: unknown, field: string): CustomField {
  const name = requireString(oneLine(label), `${field} label`, MAX_CUSTOM_FIELD_LABEL);
  return { label: name, value: requireString(oneLine(value), `${field} (${name})`, MAX_CUSTOM_FIELD_VALUE) };
}

function checkCount(fields: CustomField[]): CustomField[] | undefined {
  if (fields.length > MAX_CUSTOM_FIELDS) throw new ValidationError(`You can add at most ${MAX_CUSTOM_FIELDS} custom fields to one entry.`);
  return fields.length ? fields : undefined;
}

/** The custom fields of an entry from JSON (Claude's tools, a saved profile), or undefined when there are none. */
export function parseCustomFields(value: unknown, field: string): CustomField[] | undefined {
  return checkCount(
    list(value, field, (item, f) => {
      const c = record(item, f);
      return customField(c.label, c.value, f);
    }),
  );
}

/**
 * The custom fields an entry's form posts: customFieldLabel and
 * customFieldValue, one of each per row, in order. Rows left blank are
 * dropped; a row with only one of the two is an error.
 */
export function customFieldsFromForm(form: FormData): CustomField[] | undefined {
  const labels = form.getAll("customFieldLabel").map((v) => String(v).trim());
  const values = form.getAll("customFieldValue").map((v) => String(v).trim());
  const fields: CustomField[] = [];
  for (let i = 0; i < Math.max(labels.length, values.length); i++) {
    const label = labels[i] ?? "";
    const value = values[i] ?? "";
    if (!label && !value) continue;
    if (!label) throw new ValidationError(`Name the custom field that says "${value.slice(0, 40)}".`);
    if (!value) throw new ValidationError(`Fill in ${label}, or remove that field.`);
    fields.push(customField(label, value, "Custom field"));
  }
  return checkCount(fields);
}

/** One line: a description's line breaks become spaces. */
export function oneLine(value: unknown): unknown {
  return typeof value === "string" ? value.replace(/\s*\n\s*/g, " ") : value;
}

/** A section id made from its title, not in `used`: "Certifications" → "certifications", then "certifications-2". */
export function newSectionId(title: string, used: Iterable<string>): string {
  const taken = new Set(used);
  const base =
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "section";
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

const SECTION_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * The custom sections, checked. Each keeps its id when it has a valid one
 * that isn't taken (Claude may leave ids out); the rest get one from their title.
 */
function customSections(value: unknown): CustomSection[] | undefined {
  if (value === undefined) return undefined;
  const sections = list(value, "customSections", (item, f) => {
    const s = record(item, f);
    return {
      id: typeof s.id === "string" ? s.id : "",
      title: customSectionTitle(s.title, `${f}.title`),
      entries: list(s.entries, `${f}.entries`, (entry, g) => {
        const e = record(entry, g);
        return {
          title: requireString(e.title, `${g}.title`, 200),
          subtitle: opt(e.subtitle, `${g}.subtitle`, 200),
          date: opt(e.date, `${g}.date`, 100),
          description: opt(oneLine(e.description), `${g}.description`, MAX_PROJECT_DESCRIPTION),
          location: opt(e.location, `${g}.location`, 200),
          url: opt(e.url, `${g}.url`, 2000),
          technologies: courseList(stringArray(e.technologies, `${g}.technologies`)),
          customFields: parseCustomFields(e.customFields, `${g}.customFields`),
        };
      }),
      ...(s.hidden === true && { hidden: true }),
    };
  });
  if (sections.length > MAX_CUSTOM_SECTIONS) {
    throw new ValidationError(`A resume can have at most ${MAX_CUSTOM_SECTIONS} sections of your own.`);
  }
  const titles = new Set<string>();
  const ids = new Set<string>();
  for (const section of sections) {
    const lower = section.title.toLowerCase();
    if (titles.has(lower)) throw new ValidationError(`There's already a section called ${section.title}.`);
    titles.add(lower);
    if (!SECTION_ID.test(section.id) || section.id.length > 60 || ids.has(section.id)) {
      section.id = newSectionId(section.title, ids);
    }
    ids.add(section.id);
  }
  return sections;
}

/** Check that unknown input (a form post, parsed JSON) is a valid Profile. */
export function parseProfile(input: unknown): Profile {
  const p = record(input, "Profile");
  return {
    name: requireString(p.name, "name", 200),
    headline: opt(p.headline, "headline"),
    location: opt(p.location, "location"),
    email: opt(p.email, "email"),
    website: opt(p.website, "website"),
    linkedin: opt(p.linkedin, "linkedin"),
    github: opt(p.github, "github"),
    customFields: parseCustomFields(p.customFields, "customFields"),
    summary: opt(p.summary, "summary", 5000),
    skills: list(p.skills, "skills", (item, f) => {
      const s = record(item, f);
      return { label: requireString(s.label, `${f}.label`), items: stringArray(s.items, `${f}.items`) };
    }),
    experience: list(p.experience, "experience", (item, f) => {
      const e = record(item, f);
      return {
        company: requireString(e.company, `${f}.company`),
        title: requireString(e.title, `${f}.title`),
        location: opt(e.location, `${f}.location`),
        start: opt(e.start, `${f}.start`),
        end: opt(e.end, `${f}.end`),
        bullets: stringArray(e.bullets, `${f}.bullets`),
        bulletNotes: bulletNotes(e.bulletNotes, stringArray(e.bullets, `${f}.bullets`).length, `${f}.bulletNotes`),
        technologies: stringArray(e.technologies, `${f}.technologies`),
        skillsLabel: opt(e.skillsLabel, `${f}.skillsLabel`, MAX_SKILLS_LABEL),
        customFields: parseCustomFields(e.customFields, `${f}.customFields`),
      };
    }),
    projects: list(p.projects, "projects", (item, f) => {
      const pr = record(item, f);
      return {
        name: requireString(pr.name, `${f}.name`),
        description: opt(pr.description, `${f}.description`, 2000),
        url: opt(pr.url, `${f}.url`, 2000),
        technologies: stringArray(pr.technologies, `${f}.technologies`),
        customFields: parseCustomFields(pr.customFields, `${f}.customFields`),
      };
    }),
    education: list(p.education, "education", (item, f) => {
      const ed = record(item, f);
      return {
        institution: requireString(ed.institution, `${f}.institution`),
        degree: opt(ed.degree, `${f}.degree`),
        location: opt(ed.location, `${f}.location`),
        date: opt(ed.date, `${f}.date`),
        gpa: opt(ed.gpa, `${f}.gpa`, 20),
        honors: opt(ed.honors, `${f}.honors`),
        minor: opt(ed.minor, `${f}.minor`),
        coursework: courseList(stringArray(ed.coursework, `${f}.coursework`)),
        customFields: parseCustomFields(ed.customFields, `${f}.customFields`),
      };
    }),
    customSections: customSections(p.customSections),
    ...(p.projectsSection === "hidden" || p.projectsSection === "removed" ? { projectsSection: p.projectsSection } : {}),
  };
}

export function getProfile(): Profile | null {
  const row = getDb().prepare("SELECT data FROM profile WHERE id = 1").get() as
    | { data: string }
    | undefined;
  return row ? (JSON.parse(row.data) as Profile) : null;
}

export function saveProfile(input: unknown): Profile {
  const profile = parseProfile(input);
  const before = getProfile();
  getDb()
    .prepare(
      `INSERT INTO profile (id, data) VALUES (1, ?)
       ON CONFLICT (id) DO UPDATE SET
         data = excluded.data,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    )
    .run(JSON.stringify(profile));
  recordProfileChanges(before, profile);
  return profile;
}
