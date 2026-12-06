import { getDb } from "./client.server";
import { recordProfileChanges } from "./activity.server";
import {
  isRecord,
  optionalString,
  requireString,
  stringArray,
  ValidationError,
} from "./validate.server";
import { MAX_SKILLS_LABEL } from "../resume-limits";

export type SkillGroup = { label: string; items: string[] };
export type Experience = {
  company: string;
  title: string;
  /** e.g. "Los Angeles, CA (Remote)" */
  location?: string;
  start?: string;
  end?: string;
  bullets: string[];
  /** The role's highlighted skills: the "Technologies:" line under the role. */
  technologies?: string[];
  /** That line's heading, "Technologies" when unset (see skillsLabel in resume-limits.ts). */
  skillsLabel?: string;
};
export type Project = { name: string; description?: string; url?: string; technologies?: string[] };
export type Education = {
  institution: string;
  degree?: string;
  location?: string;
  /** Graduation date only, e.g. "May 2015". */
  date?: string;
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
  summary?: string;
  skills: SkillGroup[];
  experience: Experience[];
  languages: string[];
  projects: Project[];
  /** Optional because profiles saved before it existed don't have it. */
  education?: Education[];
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

function opt(value: unknown, field: string, max?: number): string | undefined {
  return optionalString(value, field, max) ?? undefined;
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
        technologies: stringArray(e.technologies, `${f}.technologies`),
        skillsLabel: opt(e.skillsLabel, `${f}.skillsLabel`, MAX_SKILLS_LABEL),
      };
    }),
    languages: stringArray(p.languages, "languages"),
    projects: list(p.projects, "projects", (item, f) => {
      const pr = record(item, f);
      return {
        name: requireString(pr.name, `${f}.name`),
        description: opt(pr.description, `${f}.description`, 2000),
        url: opt(pr.url, `${f}.url`, 2000),
        technologies: stringArray(pr.technologies, `${f}.technologies`),
      };
    }),
    education: list(p.education, "education", (item, f) => {
      const ed = record(item, f);
      return {
        institution: requireString(ed.institution, `${f}.institution`),
        degree: opt(ed.degree, `${f}.degree`),
        location: opt(ed.location, `${f}.location`),
        date: opt(ed.date, `${f}.date`),
      };
    }),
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
