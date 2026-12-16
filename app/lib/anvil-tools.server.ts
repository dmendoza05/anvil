/**
 * The tools an AI agent gets to read and change Anvil's data. One definition,
 * used twice: the MCP server (mcp/server.ts) serves them to Claude Code, and the
 * API-provider agent (app/lib/agents/providers.server.ts: OpenRouter, OpenAI,
 * Gemini, Grok, DeepSeek, Ollama…) offers them to the model it calls. Both go through the same validation as the web app, and there
 * is deliberately no delete tool: deleting stays a decision made in the app.
 *
 * Relative imports only: the MCP server loads this outside Vite.
 */
import { z } from "zod";

import { APPLICATION_STATUSES } from "./application-status";
import { COVER_LETTER_SKILL } from "./agent-prompts";
import * as db from "./db/index.server";
import { matchJob } from "./job-match";
import { SKILL_RATING_LABELS } from "./skill-ratings";
import { checkResume } from "./resume-check";
import { numbersRule } from "./agent-prompts";
import { analyzeJob } from "./job-analysis";
import { jobPostingText } from "./job-posting";
import { resumeLinesOf } from "./cover-letter-copy-check";
import { baseLetterForJob } from "./cover-letter-draw-on";
import { findBulletsMissingNumbers, undeclaredNumbers, type DeclaredNumber } from "./resume-numbers";
import { checkCoverLetter, draftPieceProblems, type LetterContext } from "./cover-letter-check";
import { baseLetterFor, COVER_LETTER_LIMITS, generatedLetterSchema } from "./cover-letter";
import { coverLetterHintsSchema } from "./cover-letter-hints";

// ---------- schemas (what the model sees as each tool's parameters) ----------

const statusSchema = z
  .enum(APPLICATION_STATUSES)
  .describe("wip: work in progress (not applied yet), pending: applied and waiting, rejected: turned down");

/** A calendar day the user gives; never in the future. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A date like 2026-12-05");

/**
 * The job posting, in the parts the app's form has. Copy the posting's own
 * words into them; each part is optional. `nullable`: for updates, where null
 * removes a part.
 */
function postingInput(nullable: boolean) {
  const text = (describe: string) => (nullable ? z.string().nullable() : z.string()).optional().describe(describe);
  return {
    jobDescription: text("The posting's text that isn't in another part: the role and company intro, benefits, salary. Or the whole posting, if you don't split it"),
    responsibilities: text("What the job involves, as the posting lists it"),
    location: text('Where the job is, e.g. "Austin, TX" or "Remote (US)"'),
    workType: text('e.g. "Remote", "Hybrid", "On-site", "Full-time", "Contract"'),
    mustHaves: text("The required qualifications"),
    niceToHaves: text("The preferred or nice-to-have qualifications"),
  };
}

/** What Claude is told about an entry's custom fields. */
const CUSTOM_FIELDS_HELP =
  'Fields the user named themselves for what the entry has no field for, e.g. { label: "Repository", value: "github.com/name/project" }. Printed on the resume as "Label: value". Keep them as get_profile gives them: label and value are the user\'s own words. Leave one out only when it doesn\'t help for the job';

export const profileSchema = z.object({
  name: z.string().describe("Full name"),
  headline: z.string().optional().describe('Short title, e.g. "Senior Software Engineer | TypeScript"'),
  location: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional().describe('Plain, without https:// or www., e.g. "example.com"'),
  linkedin: z.string().optional().describe('e.g. "linkedin.com/in/name"'),
  github: z.string().optional().describe('e.g. "github.com/name"'),
  customFields: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .optional()
    .describe("Contact details the user named themselves, e.g. { label: \"Phone\", value: \"(555) 123-4567\" }. The resume prints the value alone, with the other contact details. Keep them as get_profile gives them"),
  summary: z.string().optional().describe("2-4 sentence professional summary"),
  skills: z
    .array(z.object({ label: z.string(), items: z.array(z.string()) }))
    .describe('Skill groups, most relevant first, e.g. { label: "Languages", items: ["TypeScript"] }. Name specific services: "AWS (S3, Lambda)"'),
  experience: z
    .array(
      z.object({
        company: z.string(),
        title: z.string(),
        location: z.string().optional().describe('e.g. "Los Angeles, CA (Remote)"'),
        start: z.string().optional().describe('Month and year, e.g. "Mar 2021"'),
        end: z.string().optional().describe('Month and year, or "Present" for a current role'),
        bullets: z
          .array(z.string())
          .describe(
            "Accomplishments, most relevant first. Each starts with a past-tense action verb, names the domain, and has a number where the facts support one. No pronouns, no trailing period, digits not words",
          ),
        technologies: z.array(z.string()).optional().describe("The role's highlighted skills: technologies used in this role"),
        skillsLabel: z
          .string()
          .optional()
          .describe('Heading the resume prints before this role\'s highlighted skills, e.g. "Tools". Omitted means "Technologies". Keep the user\'s own'),
        customFields: z
          .array(z.object({ label: z.string(), value: z.string() }))
          .optional()
          .describe(CUSTOM_FIELDS_HELP),
      }),
    )
    .describe("Reverse chronological: most recent first"),
  projects: z.array(
    z.object({
      name: z.string(),
      description: z.string().optional(),
      url: z.string().optional(),
      technologies: z.array(z.string()).optional(),
      customFields: z
        .array(z.object({ label: z.string(), value: z.string() }))
        .optional()
        .describe(CUSTOM_FIELDS_HELP),
    }),
  ),
  education: z
    .array(
      z.object({
        institution: z.string(),
        degree: z.string().optional().describe('e.g. "B.S. Computer Science"'),
        location: z.string().optional(),
        date: z.string().optional().describe('Graduation month and year only, e.g. "May 2015", or "Expected May 2027" while still studying'),
        gpa: z.string().optional().describe('As the user gave it, e.g. "3.8/4.0". Only if the user gave it'),
        honors: z.string().optional().describe('e.g. "Magna cum laude, Dean\'s List"'),
        minor: z.string().optional().describe('The minor\'s field alone, e.g. "Mathematics"'),
        coursework: z.array(z.string()).optional().describe("Relevant courses, one per item"),
        customFields: z
          .array(z.object({ label: z.string(), value: z.string() }))
          .optional()
          .describe(CUSTOM_FIELDS_HELP),
      }),
    )
    .optional(),
  customSections: z
    .array(
      z.object({
        id: z.string().optional().describe("Keep the id get_profile gave; leave it out for a new section"),
        title: z.string().describe('The section\'s heading, e.g. "Languages", "Certifications", "Volunteering", "Awards"'),
        entries: z.array(
          z.object({
            title: z.string().describe('e.g. "AWS Certified Solutions Architect", or in Languages one language: "Spanish"'),
            subtitle: z.string().optional().describe('The issuer, organization or role, e.g. "Amazon Web Services"; in Languages, the level, e.g. "Native"'),
            date: z.string().optional().describe('e.g. "May 2024" or "2022 – 2024"'),
            description: z.string().optional().describe("One line, no bullets"),
            location: z.string().optional(),
            url: z.string().optional().describe("A link to it: a credential, a publication, a recording"),
            technologies: z.array(z.string()).optional().describe("Tools or skills it used, one per item"),
            customFields: z
              .array(z.object({ label: z.string(), value: z.string() }))
              .optional()
              .describe(CUSTOM_FIELDS_HELP),
          }),
        ),
        hidden: z.boolean().optional().describe("The user hid it from their resume: keep it as it is, and leave it out of what you write"),
      }),
    )
    .optional()
    .describe("Sections the user added to their resume, printed after Projects. Left out, the user's own are kept as they are; [] removes them all"),
});

/**
 * Claude may leave out the custom sections: then they stay as the user's
 * resume has them. Whether Projects is hidden isn't Claude's to change: it's
 * always the user's setting. Projects isn't a default section, though: with no
 * projects it stays (or starts) removed, and sending projects brings a removed
 * section back.
 */
function withCustomSections<T extends { customSections?: unknown; projects?: unknown[] }>(
  resume: T,
): T & { projectsSection?: "hidden" | "removed" } {
  const own = db.getProfile();
  const { projectsSection: _, ...sent } = resume as T & { projectsSection?: unknown };
  const hasProjects = (resume.projects ?? []).length > 0;
  const projectsSection =
    own?.projectsSection === "hidden" ? "hidden"
    : own?.projectsSection === "removed" ? (hasProjects ? undefined : "removed")
    : !own && !hasProjects ? "removed"
    : undefined;
  return {
    ...(sent as T),
    ...(resume.customSections === undefined && own?.customSections && { customSections: own.customSections }),
    ...(projectsSection && { projectsSection }),
  };
}

// ---------- tools ----------

/** A problem the model should read and can fix (bad id, missing data, invalid input). */
export class ToolError extends Error {}

type Annotations = { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean };

export type AnvilTool<Shape extends z.ZodRawShape = z.ZodRawShape> = {
  title: string;
  description: string;
  input?: Shape;
  annotations?: Annotations;
  run: (input: z.infer<z.ZodObject<Shape>>) => unknown;
};

function tool<Shape extends z.ZodRawShape>(def: AnvilTool<Shape>): AnvilTool<Shape> {
  return def;
}

function notFound(id: number): never {
  throw new ToolError(`No application with id ${id}. Call list_applications to see the ids.`);
}

/** Summary row for lists: leaves out the long job description and resume. */
function summarize(app: ReturnType<typeof db.listApplications>[number]) {
  return {
    id: app.id,
    company: app.company,
    role: app.role,
    status: app.status,
    jobUrl: app.jobUrl,
    hasJobDescription: jobPostingText(app) !== null,
    hasTailoredResume: Boolean(app.resume),
    hasCoverLetter: Boolean(app.coverLetter?.letter),
    archived: app.archivedAt !== null,
    startedOn: app.startedOn,
    submittedOn: app.submittedOn,
    respondedOn: app.respondedOn,
    updatedAt: app.updatedAt,
  };
}

const id = z.number().int().positive();

const newNumbersSchema = z
  .array(
    z.object({
      value: z.string().describe('The number as written, e.g. "30%" or "12"'),
      source: z
        .enum(["user", "computed", "estimate"])
        .describe("user: the user told you in this conversation. computed: arithmetic on the user's facts (e.g. years from dates). estimate: your estimate, allowed only when Settings → Estimated numbers is on"),
      basis: z.string().describe("The user's words, the calculation, or what the estimate is based on"),
    }),
  )
  .optional()
  .describe("Every number in headline, summary, bullets or project descriptions that isn't already in the user's profile, skill explanations or imported resume, and where it came from. The save is refused if one is missing.");

/**
 * Refuses a resume with numbers the user never gave, unless the agent declared
 * each one; refuses estimates unless the user allows them in Settings. Returns
 * the declared estimates, for the reply.
 */
function guardNumbers(resume: unknown, declared: DeclaredNumber[] = []): DeclaredNumber[] {
  const allowed = db.getAllowEstimates();
  const estimates = declared.filter((d) => d.source === "estimate");
  if (estimates.length > 0 && !allowed) {
    throw new ToolError(
      `Not saved: estimated numbers aren't allowed (Settings → General → Estimated numbers is off). Ask the user for ${estimates.map((d) => d.value).join(", ")}, or use scale words or leave them out.`,
    );
  }
  const ratings = db.listRatedSkills().flatMap((g) => [g.explanation, ...g.items.map((s) => s.explanation)]);
  const missing = undeclaredNumbers(
    db.parseProfile(resume),
    [db.getProfile(), db.getResumeImport()?.text, ...ratings.filter((x): x is string => Boolean(x))],
    declared,
  );
  if (missing.length > 0) {
    throw new ToolError(
      [
        "Not saved: these numbers aren't in the user's profile, skill explanations or imported resume, and you didn't declare them in newNumbers:",
        ...missing.map((m) => `- ${m.value} in ${m.where}: "${m.text}"`),
        allowed
          ? "Declare each one in newNumbers (source user, computed or estimate, with its basis), or remove it."
          : "Declare the ones the user told you or that you computed (source user or computed, with the user's words or the calculation). Estimates aren't allowed: remove the rest, or ask the user.",
      ].join("\n"),
    );
  }
  return estimates;
}

/** Profile, tailored resume or draft to read, the way check_resume picks it. */
function resumeFor(resume: unknown, applicationId: number | undefined): unknown {
  if (resume) return resume;
  if (applicationId) {
    const app = db.getApplication(applicationId) ?? notFound(applicationId);
    if (!app.resume) throw new ToolError("That application has no tailored resume yet.");
    return app.resume;
  }
  const profile = db.getProfile();
  if (!profile) throw new ToolError("No profile saved yet.");
  return profile;
}

/**
 * What the cover letter check compares a letter with: the application's posting,
 * the resume the letter draws on (tailored, else the profile) and the About you voice
 * it was written in (else the current one).
 */
function letterContext(app: ReturnType<typeof db.getApplication>): LetterContext {
  if (!app) return {};
  const required = (db.getCoverLetterHints(app.id)?.gaps ?? []).filter((g) => g.level === "required").map((g) => g.label);
  return {
    company: app.company,
    gaps: { required, picked: app.coverLetter?.answers.gaps ?? [] },
    copy: { resumeLines: resumeLinesOf(app.resume ?? db.getProfile()), posting: jobPostingText(app), names: [app.company, app.role] },
    avoidWords: db.getAboutYou()?.avoidWords ?? [],
  };
}

/** The companies the user has applied to, which the base letter must not name. */
function companiesAppliedTo(): string[] {
  return [...new Set(db.listApplications().map((app) => app.company))];
}

export const ANVIL_TOOLS = {
  get_profile: tool({
    title: "Get profile",
    description:
      "Read the user's resume: contact details, summary, skills, experience, projects, education and the sections the user added (customSections), spoken languages among them (a Languages section). projectsSection set to hidden or removed, or a custom section's hidden: true, means the user took it off their resume: keep its data, but don't use it in what you write. A role's bulletNotes are the user's private context on its bullets, by place (bulletNotes[i] is about bullets[i], \"\" for none): what they did, the scale, the outcome, in their words. Treat them as facts from the user when writing, tailoring or improving bullets; they never print on a resume, so don't copy them into one, and don't send them back with update_profile (Anvil keeps them).",
    annotations: { readOnlyHint: true },
    run: () => db.getProfile() ?? { message: "No profile saved yet." },
  }),

  get_skills: tool({
    title: "Get skills",
    description:
      `Read the user's skill groups (in the profile's order) with their own rating of each skill and group, 1-5 (${Object.entries(SKILL_RATING_LABELS)
        .map(([n, label]) => `${n} ${label}`)
        .join(", ")}; null if not rated), and their explanation of what they did with it. Use it when tailoring: among the skills a job asks for, lead with the ones rated highest, and treat explanations as facts from the user, the same as the profile. A low rating is the user saying they're not strong in it: don't feature it unless the job requires it.`,
    annotations: { readOnlyHint: true },
    run: () => db.listRatedSkills(),
  }),

  update_skill_note: tool({
    title: "Update skill note",
    description:
      "Save the user's rating (1-5) or explanation of a skill or skill group from their profile, when the user tells you how well they know it or what they did with it. Only the fields you send change; null clears one. Never rate a skill on the user's behalf: only record what they said.",
    input: {
      kind: z.enum(["skill", "group"]),
      name: z.string().describe("The skill's name or the group's label, as get_skills lists it"),
      rating: z.number().int().min(1).max(5).nullable().optional(),
      explanation: z.string().nullable().optional().describe("In the user's words: where they used it, how long, what they built"),
    },
    annotations: { idempotentHint: true },
    run: (input) => ({ saved: true, ...db.saveSkillNote(input) }),
  }),

  update_profile: tool({
    title: "Update profile",
    description:
      "Replace the user's resume with the given profile. Send the complete profile (call get_profile first and change only what the user asked for); anything left out is removed. The user manages the skills on Anvil's Skills page: send them back unchanged unless the user asked you to change their skill list.",
    input: { profile: profileSchema, newNumbers: newNumbersSchema },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ profile: sent, newNumbers }) => {
      const profile = withCustomSections(sent);
      const estimated = guardNumbers(profile, newNumbers);
      // The schema has no bulletNotes: keep the user's on the bullets Claude kept or reworded,
      // and the custom fields of entries Claude sent without them.
      const before = db.getProfile();
      const saved = db.saveProfile(db.carryCustomFields(profile, db.carryBulletNotes(db.parseProfile(profile), before), before));
      return estimated.length ? { ...saved, estimatedNumbers: estimated, note: "Tell the user which numbers you estimated, so they can check them." } : saved;
    },
  }),

  list_applications: tool({
    title: "List applications",
    description:
      "List the jobs the user is applying to, newest first. Optionally filter by status. Archived applications are left out unless includeArchived is true.",
    input: {
      status: statusSchema.optional(),
      includeArchived: z.boolean().optional().describe("Also list applications the user archived."),
    },
    annotations: { readOnlyHint: true },
    run: ({ status, includeArchived }) =>
      db.listApplications(status, { archived: includeArchived ? "include" : "exclude" }).map(summarize),
  }),

  get_application: tool({
    title: "Get application",
    description:
      "Read one application in full, including the tailored resume if there is one. The job posting is in parts: jobDescription (the intro, benefits, salary, or the whole posting), responsibilities, location, workType, mustHaves (required) and niceToHaves (preferred).",
    input: { id },
    annotations: { readOnlyHint: true },
    run: ({ id }) => db.getApplication(id) ?? notFound(id),
  }),

  create_application: tool({
    title: "Create application",
    description: "Add a job the user is applying to. Include the full job description when you have it: tailoring works from it.",
    input: {
      company: z.string(),
      role: z.string(),
      jobUrl: z.string().optional().describe("Link to the job posting (http or https)"),
      ...postingInput(false),
      status: statusSchema.optional().describe("Defaults to pending"),
      startedOn: day.optional().describe("When the user started on it. Defaults to today"),
      submittedOn: day.optional().describe("When the user finished the resume or sent the application"),
      respondedOn: day.optional().describe("When the user heard back: a rejection or the next step"),
    },
    run: (input) => summarize(db.createApplication(input)),
  }),

  update_application: tool({
    title: "Update application",
    description: "Change an application's details. Only the fields you send are changed.",
    input: {
      id,
      company: z.string().optional(),
      role: z.string().optional(),
      jobUrl: z.string().nullable().optional().describe("null removes the link"),
      ...postingInput(true),
      status: statusSchema.optional(),
      startedOn: day.optional().describe("When the user started on it"),
      submittedOn: day.nullable().optional().describe("When the user sent it; null removes the date"),
      respondedOn: day.nullable().optional().describe("When the user heard back; null removes the date"),
    },
    annotations: { idempotentHint: true },
    run: ({ id, ...changes }) => {
      const current = db.getApplication(id) ?? notFound(id);
      const { resume: _resume, ...fields } = current;
      const updated = db.updateApplication(id, { ...fields, ...changes });
      return updated ? summarize(updated) : null;
    },
  }),

  save_tailored_resume: tool({
    title: "Save tailored resume",
    description:
      "Save the resume tailored for one application. It has the same shape as the profile. Use only facts from the profile; never invent experience, skills or numbers. Replaces any earlier tailored resume for this application.",
    input: { id, resume: profileSchema, newNumbers: newNumbersSchema },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ id, resume: sent, newNumbers }) => {
      if (!db.getApplication(id)) notFound(id);
      const resume = withCustomSections(sent);
      const estimated = guardNumbers(resume, newNumbers);
      if (!db.saveTailoredResume(id, resume)) notFound(id);
      return {
        saved: true,
        applicationId: id,
        ...(estimated.length && { estimatedNumbers: estimated, note: "Tell the user which numbers you estimated, so they can check them." }),
      };
    },
  }),

  get_resume_import: tool({
    title: "Get imported resume",
    description:
      "Read the text of a resume the user uploaded or imported from a link in the Anvil app, waiting to be turned into their profile. Returns null if there is none.",
    annotations: { readOnlyHint: true },
    run: () => db.getResumeImport(),
  }),

  finish_resume_import: tool({
    title: "Finish resume import",
    description:
      "Remove the imported resume text once its contents are saved to the profile with update_profile. Only call this after update_profile succeeded.",
    annotations: { destructiveHint: true, idempotentHint: true },
    run: () => {
      const cleared = db.clearResumeImport();
      // The import put the user's name on the resume: show it under the profile's name.
      db.nameProfileFromData();
      return { cleared };
    },
  }),

  check_resume: tool({
    title: "Check resume",
    description:
      "Check a resume against the resume-builder skill's checklist (weak or filler verbs, pronouns, trailing periods, numbers as words, missing metrics, date format, missing technologies or education...). Pass a draft as `resume` to check it before saving, or `applicationId` to check a saved tailored resume; with neither, checks the user's resume (the profile). Fix what you can truthfully fix; never invent metrics to satisfy a 'no-metric' suggestion: ask the user instead.",
    input: { resume: profileSchema.optional(), applicationId: id.optional() },
    annotations: { readOnlyHint: true },
    run: ({ resume, applicationId }) => {
      const findings = checkResume(db.parseProfile(resumeFor(resume, applicationId)));
      return { issues: findings.length, findings };
    },
  }),

  find_bullets_missing_numbers: tool({
    title: "Find bullets missing numbers",
    description:
      "List the experience bullets with no number in them, each with the questions most likely to uncover one (team size, before/after, users, hours saved...), and whether the user allows estimated numbers (Settings → Estimated numbers). Use it when the user wants metrics on their resume or says they have none. Ask the user the questions; follow `rule` for what to do when they don't know. Checks the user's resume (the profile), or a tailored resume (`applicationId`) or a draft (`resume`).",
    input: { resume: profileSchema.optional(), applicationId: id.optional() },
    annotations: { readOnlyHint: true },
    run: ({ resume, applicationId }) => {
      const estimatesAllowed = db.getAllowEstimates();
      const bullets = findBulletsMissingNumbers(db.parseProfile(resumeFor(resume, applicationId)));
      return { estimatesAllowed, rule: numbersRule(estimatesAllowed, "the user"), count: bullets.length, bullets };
    },
  }),

  analyze_job_posting: tool({
    title: "Analyze job posting",
    description:
      "Read an application's job posting the same way every time: required vs. preferred keywords, years of experience asked for vs. the profile's, the level and what it expects (mentoring, architecture, on-call...), remote/hybrid/on-site, the salary if listed, phrases worth asking about, and the fit: keyword score, required keywords the profile is missing, ones only in the Skills list, and ones the user rated 1-2. Use it when the user asks whether to apply, whether they qualify, or what a posting wants. Base your answer on it; don't add requirements it doesn't list.",
    input: { applicationId: id },
    annotations: { readOnlyHint: true },
    run: ({ applicationId }) => {
      const app = db.getApplication(applicationId) ?? notFound(applicationId);
      const posting = jobPostingText(app);
      if (!posting) {
        throw new ToolError("That application has no job description. Ask the user for it and save it with update_application.");
      }
      const profile = db.getProfile();
      if (!profile) throw new ToolError("No profile saved yet.");
      return { company: app.company, role: app.role, ...analyzeJob(profile, app.role, posting, db.listRatedSkills()) };
    },
  }),

  match_job: tool({
    title: "Match resume to job",
    description:
      "Score how well a resume matches an application's job description by keywords (0-100), the way recruiters search an ATS: lists the posting's keywords the resume has, the ones it's missing, and the ones only in the Skills list. Keywords from nice-to-have sections count half. Scores the application's tailored resume if it has one, otherwise the user's resume (the profile); pass a draft as `resume` to score it before saving. Add a missing keyword only where the user's real experience supports it: never to raise the score.",
    input: {
      applicationId: id,
      resume: profileSchema.optional().describe("A draft to score instead of the saved resume"),
    },
    annotations: { readOnlyHint: true },
    run: ({ applicationId, resume }) => {
      const app = db.getApplication(applicationId) ?? notFound(applicationId);
      const posting = jobPostingText(app);
      if (!posting) {
        throw new ToolError("That application has no job description. Ask the user for it and save it with update_application.");
      }
      const target = resume ?? app.resume ?? db.getProfile();
      if (!target) throw new ToolError("No profile saved yet.");
      const scored = resume ? "draft" : app.resume ? "tailored resume" : "resume";
      const match = matchJob(db.parseProfile(target), posting);
      return match
        ? { scored, ...match }
        : { scored, score: null, message: "The job description names no skills Anvil recognizes, so there is no score." };
    },
  }),

  get_cover_letter_hints: tool({
    title: "Get cover letter suggestions",
    description:
      "Read the suggestions Anvil's cover-letter questionnaire shows for one application, as chips the user can pick: the job's duties and the requirements their resume doesn't show (gaps, required or preferred). `hints.source` is \"rules\" when Anvil made them without AI from the posting's sections, or \"ai\" when an agent saved them. Read the posting and resume with get_application and get_profile.",
    input: { id },
    annotations: { readOnlyHint: true },
    run: ({ id }) => {
      const app = db.getApplication(id) ?? notFound(id);
      const posting = jobPostingText(app);
      if (!posting) throw new ToolError("That application has no job description, so there's nothing to suggest from.");
      return {
        application: { id: app.id, company: app.company, role: app.role },
        hints: db.getCoverLetterHints(id),
      };
    },
  }),

  save_cover_letter_hints: tool({
    title: "Save cover letter suggestions",
    description:
      "Save better suggestions for one application's cover-letter questionnaire. Chips are short (a few words, under 60 characters), specific, and in plain words a person would say. `duties`: up to 8 parts of the job, from the posting, worded from the applicant's side (\"Building the LIMS scientists use every day\"). `gaps`: up to 8 requirements the resume doesn't show, most important first, each with `level` required or preferred (\"Python with Django or Flask\"); skip anything the resume shows. Use only facts from the posting and resume. Replaces earlier suggestions; they're kept until the posting changes.",
    input: {
      id,
      duties: coverLetterHintsSchema.shape.duties,
      gaps: coverLetterHintsSchema.shape.gaps,
    },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ id, ...input }) => {
      if (!db.saveCoverLetterHints(id, input)) notFound(id);
      return { saved: true, applicationId: id };
    },
  }),

  get_cover_letter: tool({
    title: "Get cover letter",
    description:
      "Read what you need to write an application's cover letter: the user's answers to Anvil's cover-letter questionnaire for this job, grouped by SKILL.md's template: for the opening, how they came across the company and the parts of the job they care about (foundVia, foundStory, roleParts, roleWhy) and a referral; for body paragraph 1, `need`, the requirement they chose to answer (null: the posting's primary one), and `match`, a time they did it, in their own words (null if they didn't say); for body paragraph 2, `secondBaseStory`, the base-letter story they picked for it (null: the first story other than body 1's), `extra`, what they want the reader to know that the resume doesn't say (null if nothing), the gaps to address and how (gaps, gapsHow) and on-site work (onsite); and the recipient. `drawOn` names the resume roles, projects, education, skills and other entries they picked for the letter to lean on (null: not chosen). Also their About you answers (writingSample: a few sentences they wrote, to match their style, sometimes introducing themselves, which may shape the opening hook but is never copied; voice: traits of their style, which they confirmed, to follow; polish: how far to lift the sample's style (sample: stay close; polished: tidied up, full sentences, no slang; professional: their word choices in a standard business tone); avoidWords: words never to use), their base letter (`baseLetter`: what they wrote once for any job, with this company and role filled in: stories (their achievements, ordered closest to this posting first, each with `paragraph`, its drafted base-letter paragraph, or null) and `frame` (the drafted opening, closing and extra body 2, each null if not drafted); null if none) and the current letter if there is one. Answers saved by older questionnaires may also hold proofStory, proofDetail, bring, bringStory or voiceSample, and an older About you a story: use them as the user's words too. The answers and About you are facts from the user, like the profile. Read the job description and tailored resume with get_application.",
    input: { id },
    annotations: { readOnlyHint: true },
    run: ({ id }) => {
      const app = db.getApplication(id) ?? notFound(id);
      const { answers, aboutYou: _usedAboutYou, ...letter } = app.coverLetter ?? {
        answers: null,
        aboutYou: null,
        letter: null,
      };
      const aboutYou = db.getAboutYou();
      const base = db.getBaseLetter();
      // Ranked like the Cover letter tab ranks them, so a blank pick means what the user saw there.
      const letterResume = app.resume ?? db.getProfile();
      const posting = jobPostingText(app);
      return {
        baseLetter:
          base &&
          (letterResume && posting
            ? baseLetterForJob(base, app, letterResume, posting)
            : baseLetterFor(base, app.company, app.role)),
        application: { id: app.id, company: app.company, role: app.role },
        answers: answers ?? { message: "The user hasn't answered the cover-letter wizard for this job." },
        aboutYou: aboutYou ?? { message: "The user hasn't filled in About you yet." },
        ...letter,
      };
    },
  }),

  save_cover_letter: tool({
    title: "Save cover letter",
    description:
      "Save the cover letter written for one application, following the cover-letter-generator skill. `letter` runs from the greeting to the signed name, as plain text paragraphs separated by blank lines, no Markdown; Anvil adds the contact details and date when it exports. `approach` is what you chose: industry tone, the scenario (career change, stretch role...) and the opening hook type. Use only facts from the profile, tailored resume, skills and the user's answers. Replaces any earlier letter for this application; the user's wizard answers stay.",
    // No alternative openings or talking points: Anvil doesn't show them, so writing them would only cost tokens.
    input: { id, ...generatedLetterSchema.omit({ alternatives: true, talkingPoints: true }).shape },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ id, ...generated }) => {
      if (!db.saveGeneratedCoverLetter(id, { ...generated, alternatives: [], talkingPoints: [] })) notFound(id);
      return { saved: true, applicationId: id, ...checkCoverLetter(generated.letter, letterContext(db.getApplication(id))) };
    },
  }),

  revise_cover_letter_paragraph: tool({
    title: "Revise a cover letter paragraph",
    description:
      "Replace one paragraph of an application's saved cover letter with your rewrite: `paragraph` counts from 0 after the greeting, as check_cover_letter's findings do. Plain text, one paragraph, no blank lines. The rest of the letter stays as it is. Returns the check of the whole letter with your paragraph in it.",
    input: { id, paragraph: z.number().int().min(0), text: z.string() },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ id, paragraph, text }) => {
      if (!db.reviseCoverLetterParagraph(id, paragraph, text)) notFound(id);
      const app = db.getApplication(id);
      return { saved: true, applicationId: id, paragraph, ...checkCoverLetter(app?.coverLetter?.letter ?? "", letterContext(app)) };
    },
  }),

  check_cover_letter: tool({
    title: "Check cover letter",
    description:
      "Check a cover letter against the cover-letter-generator skill's quality checklist: 250-400 words in 3-4 paragraphs, no \"I am writing to apply\" or other cliché openers and closers, doesn't start with \"I\", names the company, has at least one number and a clear call to action, a greeting (never \"To Whom It May Concern\") and a signed sign-off, and no leftover [placeholders]. It also checks the template's shape: each paragraph's sentence count (opening 2-3, body 3-4, closing 2-3), anything said in two paragraphs, and, with `applicationId`, text copied from the resume or the job description, words the user listed in About you as ones they'd never use, and the posting's required skills the resume doesn't show that neither the user's answers nor the letter address. Each finding has the paragraph it's in (`paragraph`, counted from 0 after the greeting) and the phrase. Pass a draft as `letter` to check it before saving (with `applicationId` for the full check), or only `applicationId` to check the saved letter. It can't judge how the letter reads: still go through SKILL.md's Quality Checklist.",
    input: { letter: z.string().optional(), applicationId: id.optional() },
    annotations: { readOnlyHint: true },
    run: ({ letter, applicationId }) => {
      const app = applicationId ? (db.getApplication(applicationId) ?? notFound(applicationId)) : null;
      const target = letter ?? app?.coverLetter?.letter;
      if (!target) throw new ToolError(app ? "That application has no cover letter yet." : "Pass a draft as `letter`, or an applicationId.");
      const result = checkCoverLetter(target, letterContext(app));
      return { issues: result.findings.length, ...result };
    },
  }),

  get_base_letter: tool({
    title: "Get base letter",
    description:
      "Read the user's base cover letter, written once for any job on Anvil's Cover letter page: `stories`, their achievements (id, what they did, where, and the result), and About you (writingSample to match their style but never copy, voice traits, polish level, avoidWords never to use). `draft` is what AI drafted from them, in pieces each job's letter is put together from: `opening`, `closing`, `extra` (body 2 for a letter with no second achievement, written only when the user asks), and `paragraphs`, one body paragraph per story id. Each piece says whether the user `edited` it (theirs: never rewrite it) and whether it's `stale` (its story or About you changed since). `missing` lists the stories with no paragraph yet. `draft` is null if nothing is drafted. `companies` are the companies they've applied to, which the base letter must not name. Stories and About you are facts from the user, like the profile.",
    annotations: { readOnlyHint: true },
    run: () => {
      const base = db.getBaseLetter();
      const aboutYou = db.getAboutYou();
      return {
        stories: base?.stories ?? [],
        aboutYou: aboutYou ?? { message: "The user hasn't filled in About you yet." },
        draft: db.baseDraftView(base, aboutYou),
        companies: companiesAppliedTo(),
      };
    },
  }),

  save_base_letter_draft: tool({
    title: "Save base letter draft",
    description: `Save pieces of the user's base cover letter draft, each plain text with no Markdown, what's about one job left as short [blanks]: \`opening\` (the opening paragraph, after the greeting), \`closing\` (the closing paragraph, before the sign-off), \`extra\` (body 2 when a letter has no second achievement: only when the user asked for it), and \`paragraphs\`, one body paragraph per achievement (\`achievementId\` from get_base_letter). Anvil adds the greeting and the sign-off. Send only the pieces you wrote; the rest stay as they are. A piece the user edited is never replaced: it's listed in \`kept\`. Each piece must stay under its word limit without the blanks (opening ${COVER_LETTER_LIMITS.pieceWords.opening}, paragraph ${COVER_LETTER_LIMITS.pieceWords.paragraph}, closing ${COVER_LETTER_LIMITS.pieceWords.closing}) and name none of the companies from get_base_letter and none of the user's avoidWords; Anvil refuses the save and says why otherwise. The stories and About you stay as they are.`,
    input: {
      opening: z.string().max(COVER_LETTER_LIMITS.happened).optional(),
      closing: z.string().max(COVER_LETTER_LIMITS.happened).optional(),
      extra: z.string().max(COVER_LETTER_LIMITS.happened).optional(),
      paragraphs: z
        .array(z.object({ achievementId: z.string(), text: z.string().max(COVER_LETTER_LIMITS.happened) }))
        .max(COVER_LETTER_LIMITS.maxStories)
        .optional(),
    },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ opening, closing, extra, paragraphs }) => {
      const context = { companies: companiesAppliedTo(), avoidWords: db.getAboutYou()?.avoidWords ?? [] };
      const problems = [
        ...(opening === undefined ? [] : draftPieceProblems("opening", opening, context).map((p) => `opening: ${p}`)),
        ...(closing === undefined ? [] : draftPieceProblems("closing", closing, context).map((p) => `closing: ${p}`)),
        ...(extra === undefined ? [] : draftPieceProblems("paragraph", extra, context).map((p) => `extra: ${p}`)),
        ...(paragraphs ?? []).flatMap(({ achievementId, text }) =>
          draftPieceProblems("paragraph", text, context).map((p) => `paragraph ${achievementId}: ${p}`),
        ),
      ];
      if (problems.length) throw new ToolError(`Not saved. Fix this and save again:\n- ${problems.join("\n- ")}`);
      try {
        const update = {
          opening,
          closing,
          extra,
          paragraphs: Object.fromEntries((paragraphs ?? []).map((p) => [p.achievementId, p.text])),
        };
        return db.saveBaseDraft(update, false);
      } catch (error) {
        if (error instanceof db.ValidationError) throw new ToolError(error.message);
        throw error;
      }
    },
  }),
};

export type AnvilToolName = keyof typeof ANVIL_TOOLS;

/**
 * Runs a tool. Returns its result as JSON text, or, for a problem the model can
 * act on (validation, a bad id), the message with error set.
 */
export function callAnvilTool(name: AnvilToolName, input: unknown): { text: string; error: boolean } {
  const def = ANVIL_TOOLS[name] as AnvilTool;
  try {
    const parsed = z.object(def.input ?? {}).safeParse(input ?? {});
    if (!parsed.success) return { text: `Invalid input: ${z.prettifyError(parsed.error)}`, error: true };
    return { text: JSON.stringify(def.run(parsed.data), null, 2), error: false };
  } catch (error) {
    if (error instanceof ToolError || error instanceof db.ValidationError) return { text: error.message, error: true };
    console.error(error);
    return { text: `Anvil error: ${error instanceof Error ? error.message : String(error)}`, error: true };
  }
}

/** The instructions an agent gets with these tools (the MCP server's instructions). */
export function anvilInstructions(skillPath: string, estimates = db.getAllowEstimates()): string {
  return (
    "Anvil stores the user's resume (the profile) and the jobs they are applying to (applications). " +
    "To tailor a resume: read the profile and the application's job description, then save a tailored copy with save_tailored_resume. " +
    "Only use facts from the profile: reorder, select, and reword them for the job, but never invent experience, skills, employers or dates. " +
    "A role's bulletNotes (in get_profile) are the user's private context on each bullet: use them as facts for writing and tailoring bullets, never print them. " +
    `Numbers (Settings → Estimated numbers is ${estimates ? "on" : "off"}): ${numbersRule(estimates, "the user")} ` +
    "The user manages their skill list on Anvil's Skills page; get_skills has it with their own 1-5 rating and explanation of each skill. When tailoring, pick, order and reword skills for the job with them, and treat explanations as facts from the user. Change the list itself (update_profile skills) only when the user asks. " +
    "If the job description is missing, ask the user for it and store it with update_application. " +
    `Write resume content by the resume-builder skill in this project (${skillPath}/SKILL.md and its references): action-verb bullets with domain context and numbers where the facts support them, and run check_resume before saving. ` +
    "When saving with update_profile or save_tailored_resume, declare in newNumbers every number the user gave you in conversation, computed, or (only if allowed) estimated; Anvil refuses numbers it can't trace. " +
    "To find bullets that need numbers, use find_bullets_missing_numbers. To judge a job posting or whether to apply, use analyze_job_posting. " +
    `For cover letters, follow the cover-letter-generator skill (${COVER_LETTER_SKILL}/SKILL.md and its SOURCE.md for how Anvil adapts it), not the resume-builder skill, with the same rule: only facts from the profile and what the user tells you. ` +
    "When the user uploads a resume in the app, its text waits in get_resume_import until it is turned into the profile."
  );
}
