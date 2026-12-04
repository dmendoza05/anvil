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
import * as db from "./db/index.server";
import { matchJob } from "./job-match";
import { SKILL_RATING_LABELS } from "./skill-ratings";
import { checkResume } from "./resume-check";

// ---------- schemas (what the model sees as each tool's parameters) ----------

const statusSchema = z
  .enum(APPLICATION_STATUSES)
  .describe("wip: work in progress (not applied yet), pending: applied and waiting, rejected: turned down");

export const profileSchema = z.object({
  name: z.string().describe("Full name"),
  headline: z.string().optional().describe('Short title, e.g. "Senior Software Engineer | TypeScript"'),
  location: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional().describe('Plain, without https:// or www., e.g. "example.com"'),
  linkedin: z.string().optional().describe('e.g. "linkedin.com/in/name"'),
  github: z.string().optional().describe('e.g. "github.com/name"'),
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
        technologies: z.array(z.string()).optional().describe("Technologies used in this role"),
      }),
    )
    .describe("Reverse chronological: most recent first"),
  languages: z.array(z.string()).describe("Spoken languages"),
  projects: z.array(
    z.object({
      name: z.string(),
      description: z.string().optional(),
      url: z.string().optional(),
      technologies: z.array(z.string()).optional(),
    }),
  ),
  education: z
    .array(
      z.object({
        institution: z.string(),
        degree: z.string().optional().describe('e.g. "B.S. Computer Science"'),
        location: z.string().optional(),
        date: z.string().optional().describe('Graduation month and year only, e.g. "May 2015"'),
      }),
    )
    .optional(),
});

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
    hasJobDescription: Boolean(app.jobDescription),
    hasTailoredResume: Boolean(app.resume),
    archived: app.archivedAt !== null,
    updatedAt: app.updatedAt,
  };
}

const id = z.number().int().positive();

export const ANVIL_TOOLS = {
  get_profile: tool({
    title: "Get profile",
    description: "Read the user's master resume: contact details, summary, skills, experience, languages and projects.",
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
      "Replace the user's master resume with the given profile. Send the complete profile (call get_profile first and change only what the user asked for); anything left out is removed. The user manages the skills on Anvil's Skills page: send them back unchanged unless the user asked you to change their skill list.",
    input: { profile: profileSchema },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ profile }) => db.saveProfile(profile),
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
    description: "Read one application in full, including the job description and the tailored resume if there is one.",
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
      jobDescription: z.string().optional().describe("Full text of the job posting"),
      status: statusSchema.optional().describe("Defaults to pending"),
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
      jobDescription: z.string().nullable().optional().describe("null removes the description"),
      status: statusSchema.optional(),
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
    input: { id, resume: profileSchema },
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ id, resume }) => {
      if (!db.saveTailoredResume(id, resume)) notFound(id);
      return { saved: true, applicationId: id };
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
    run: () => ({ cleared: db.clearResumeImport() }),
  }),

  check_resume: tool({
    title: "Check resume",
    description:
      "Check a resume against the resume-builder skill's checklist (weak or filler verbs, pronouns, trailing periods, numbers as words, missing metrics, date format, missing technologies or education...). Pass a draft as `resume` to check it before saving, or `applicationId` to check a saved tailored resume; with neither, checks the master profile. Fix what you can truthfully fix; never invent metrics to satisfy a 'no-metric' suggestion: ask the user instead.",
    input: { resume: profileSchema.optional(), applicationId: id.optional() },
    annotations: { readOnlyHint: true },
    run: ({ resume, applicationId }) => {
      let target: unknown = resume;
      if (!target && applicationId) {
        const app = db.getApplication(applicationId) ?? notFound(applicationId);
        if (!app.resume) throw new ToolError("That application has no tailored resume yet.");
        target = app.resume;
      }
      target ??= db.getProfile();
      if (!target) throw new ToolError("No profile saved yet.");
      const findings = checkResume(db.parseProfile(target));
      return { issues: findings.length, findings };
    },
  }),

  match_job: tool({
    title: "Match resume to job",
    description:
      "Score how well a resume matches an application's job description by keywords (0-100), the way recruiters search an ATS: lists the posting's keywords the resume has, the ones it's missing, and the ones only in the Skills list. Keywords from nice-to-have sections count half. Scores the application's tailored resume if it has one, otherwise the master profile; pass a draft as `resume` to score it before saving. Add a missing keyword only where the user's real experience supports it: never to raise the score.",
    input: {
      applicationId: id,
      resume: profileSchema.optional().describe("A draft to score instead of the saved resume"),
    },
    annotations: { readOnlyHint: true },
    run: ({ applicationId, resume }) => {
      const app = db.getApplication(applicationId) ?? notFound(applicationId);
      if (!app.jobDescription) {
        throw new ToolError("That application has no job description. Ask the user for it and save it with update_application.");
      }
      const target = resume ?? app.resume ?? db.getProfile();
      if (!target) throw new ToolError("No profile saved yet.");
      const scored = resume ? "draft" : app.resume ? "tailored resume" : "master profile";
      const match = matchJob(db.parseProfile(target), app.jobDescription);
      return match
        ? { scored, ...match }
        : { scored, score: null, message: "The job description names no skills Anvil recognizes, so there is no score." };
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
export function anvilInstructions(skillPath: string): string {
  return (
    "Anvil stores the user's master resume (the profile) and the jobs they are applying to (applications). " +
    "To tailor a resume: read the profile and the application's job description, then save a tailored copy with save_tailored_resume. " +
    "Only use facts from the profile: reorder, select, and reword them for the job, but never invent experience, skills, employers, dates, or numbers. " +
    "The user manages their skill list on Anvil's Skills page; get_skills has it with their own 1-5 rating and explanation of each skill. When tailoring, pick, order and reword skills for the job with them, and treat explanations as facts from the user. Change the list itself (update_profile skills) only when the user asks. " +
    "If the job description is missing, ask the user for it and store it with update_application. " +
    `Write resume content by the resume-builder skill in this project (${skillPath}/SKILL.md and its references): action-verb bullets with domain context and numbers where the facts support them, and run check_resume before saving. ` +
    "When the user uploads a resume in the app, its text waits in get_resume_import until it is turned into the profile."
  );
}
