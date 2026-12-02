/**
 * Anvil MCP server: lets Claude Code read and update your Anvil data.
 *
 * Claude Code starts this automatically (see .mcp.json) and talks to it over
 * stdin/stdout, so it is only reachable from your own machine. It works on the
 * same SQLite database as the web app, through the same validation, and it
 * deliberately has no delete tool: deleting stays a decision you make in the app.
 *
 * Never write to stdout here (no console.log): stdout carries the MCP protocol.
 * Use console.error for diagnostics.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// Use the project's data/ folder no matter which directory we were started from.
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.DATA_DIR ??= path.join(projectRoot, "data");

const db = await import("../app/lib/db/index.server");
const { APPLICATION_STATUSES } = await import("../app/lib/application-status");
const { checkResume } = await import("../app/lib/resume-check");
const { matchJob } = await import("../app/lib/job-match");

/** The resume-builder skill vendored in this repo (MIT, from github.com/dabydat/resume-builder-skill). */
const SKILL = ".claude/skills/resume-builder";

// ---------- schemas (what Claude sees as each tool's parameters) ----------

const statusSchema = z.enum(APPLICATION_STATUSES);

const profileSchema = z.object({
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

// ---------- helpers ----------

function json(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

function fail(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

/** Run a tool body, turning validation problems into readable tool errors. */
function run(body: () => unknown) {
  try {
    return json(body());
  } catch (error) {
    if (error instanceof db.ValidationError) return fail(error.message);
    console.error(error);
    return fail(`Anvil error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function notFound(id: number) {
  return fail(`No application with id ${id}. Call list_applications to see the ids.`);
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
    updatedAt: app.updatedAt,
  };
}

// ---------- server ----------

const server = new McpServer(
  { name: "anvil", version: "1.0.0" },
  {
    instructions:
      "Anvil stores the user's master resume (the profile) and the jobs they are applying to (applications). " +
      "To tailor a resume: read the profile and the application's job description, then save a tailored copy with save_tailored_resume. " +
      "Only use facts from the profile: reorder, select, and reword them for the job, but never invent experience, skills, employers, dates, or numbers. " +
      "If the job description is missing, ask the user for it and store it with update_application. " +
      `Write resume content by the resume-builder skill in this project (${SKILL}/SKILL.md and its references): action-verb bullets with domain context and numbers where the facts support them, and run check_resume before saving. ` +
      "When the user uploads a resume in the app, its text waits in get_resume_import until it is turned into the profile.",
  },
);

server.registerTool(
  "get_profile",
  {
    title: "Get profile",
    description: "Read the user's master resume: contact details, summary, skills, experience, languages and projects.",
    annotations: { readOnlyHint: true },
  },
  () => run(() => db.getProfile() ?? { message: "No profile saved yet." }),
);

server.registerTool(
  "update_profile",
  {
    title: "Update profile",
    description:
      "Replace the user's master resume with the given profile. Send the complete profile (call get_profile first and change only what the user asked for); anything left out is removed.",
    inputSchema: { profile: profileSchema },
    annotations: { destructiveHint: true, idempotentHint: true },
  },
  ({ profile }) => run(() => db.saveProfile(profile)),
);

server.registerTool(
  "list_applications",
  {
    title: "List applications",
    description: "List the jobs the user is applying to, newest first. Optionally filter by status.",
    inputSchema: { status: statusSchema.optional() },
    annotations: { readOnlyHint: true },
  },
  ({ status }) => run(() => db.listApplications(status).map(summarize)),
);

server.registerTool(
  "get_application",
  {
    title: "Get application",
    description: "Read one application in full, including the job description and the tailored resume if there is one.",
    inputSchema: { id: z.number().int().positive() },
    annotations: { readOnlyHint: true },
  },
  ({ id }) => {
    const app = db.getApplication(id);
    return app ? json(app) : notFound(id);
  },
);

server.registerTool(
  "create_application",
  {
    title: "Create application",
    description: "Add a job the user is applying to. Include the full job description when you have it: tailoring works from it.",
    inputSchema: {
      company: z.string(),
      role: z.string(),
      jobUrl: z.string().optional().describe("Link to the job posting (http or https)"),
      jobDescription: z.string().optional().describe("Full text of the job posting"),
      status: statusSchema.optional().describe("Defaults to pending"),
    },
  },
  (input) => run(() => summarize(db.createApplication(input))),
);

server.registerTool(
  "update_application",
  {
    title: "Update application",
    description: "Change an application's details. Only the fields you send are changed.",
    inputSchema: {
      id: z.number().int().positive(),
      company: z.string().optional(),
      role: z.string().optional(),
      jobUrl: z.string().nullable().optional().describe("null removes the link"),
      jobDescription: z.string().nullable().optional().describe("null removes the description"),
      status: statusSchema.optional(),
    },
    annotations: { idempotentHint: true },
  },
  ({ id, ...changes }) => {
    const current = db.getApplication(id);
    if (!current) return notFound(id);
    const { resume: _resume, ...fields } = current;
    return run(() => {
      const updated = db.updateApplication(id, { ...fields, ...changes });
      return updated ? summarize(updated) : null;
    });
  },
);

server.registerTool(
  "save_tailored_resume",
  {
    title: "Save tailored resume",
    description:
      "Save the resume tailored for one application. It has the same shape as the profile. Use only facts from the profile; never invent experience, skills or numbers. Replaces any earlier tailored resume for this application.",
    inputSchema: { id: z.number().int().positive(), resume: profileSchema },
    annotations: { destructiveHint: true, idempotentHint: true },
  },
  ({ id, resume }) =>
    run(() => {
      if (!db.saveTailoredResume(id, resume)) throw new db.ValidationError(`No application with id ${id}.`);
      return { saved: true, applicationId: id };
    }),
);

server.registerTool(
  "get_resume_import",
  {
    title: "Get imported resume",
    description:
      "Read the text of a resume the user uploaded or imported from a link in the Anvil app, waiting to be turned into their profile. Returns null if there is none.",
    annotations: { readOnlyHint: true },
  },
  () => run(() => db.getResumeImport()),
);

server.registerTool(
  "finish_resume_import",
  {
    title: "Finish resume import",
    description:
      "Remove the imported resume text once its contents are saved to the profile with update_profile. Only call this after update_profile succeeded.",
    annotations: { destructiveHint: true, idempotentHint: true },
  },
  () => run(() => ({ cleared: db.clearResumeImport() })),
);

server.registerTool(
  "check_resume",
  {
    title: "Check resume",
    description:
      "Check a resume against the resume-builder skill's checklist (weak or filler verbs, pronouns, trailing periods, numbers as words, missing metrics, date format, missing technologies or education...). Pass a draft as `resume` to check it before saving, or `applicationId` to check a saved tailored resume; with neither, checks the master profile. Fix what you can truthfully fix; never invent metrics to satisfy a 'no-metric' suggestion: ask the user instead.",
    inputSchema: {
      resume: profileSchema.optional(),
      applicationId: z.number().int().positive().optional(),
    },
    annotations: { readOnlyHint: true },
  },
  ({ resume, applicationId }) =>
    run(() => {
      let target: unknown = resume;
      if (!target && applicationId) {
        const app = db.getApplication(applicationId);
        if (!app) throw new db.ValidationError(`No application with id ${applicationId}.`);
        if (!app.resume) throw new db.ValidationError("That application has no tailored resume yet.");
        target = app.resume;
      }
      target ??= db.getProfile();
      if (!target) throw new db.ValidationError("No profile saved yet.");
      const findings = checkResume(db.parseProfile(target));
      return { issues: findings.length, findings };
    }),
);

server.registerTool(
  "match_job",
  {
    title: "Match resume to job",
    description:
      "Score how well a resume matches an application's job description by keywords (0-100), the way recruiters search an ATS: lists the posting's keywords the resume has, the ones it's missing, and the ones only in the Skills list. Keywords from nice-to-have sections count half. Scores the application's tailored resume if it has one, otherwise the master profile; pass a draft as `resume` to score it before saving. Add a missing keyword only where the user's real experience supports it: never to raise the score.",
    inputSchema: {
      applicationId: z.number().int().positive(),
      resume: profileSchema.optional().describe("A draft to score instead of the saved resume"),
    },
    annotations: { readOnlyHint: true },
  },
  ({ applicationId, resume }) =>
    run(() => {
      const app = db.getApplication(applicationId);
      if (!app) throw new db.ValidationError(`No application with id ${applicationId}. Call list_applications to see the ids.`);
      if (!app.jobDescription) {
        throw new db.ValidationError("That application has no job description. Ask the user for it and save it with update_application.");
      }
      const target = resume ?? app.resume ?? db.getProfile();
      if (!target) throw new db.ValidationError("No profile saved yet.");
      const scored = resume ? "draft" : app.resume ? "tailored resume" : "master profile";
      const match = matchJob(db.parseProfile(target), app.jobDescription);
      return match
        ? { scored, ...match }
        : { scored, score: null, message: "The job description names no skills Anvil recognizes, so there is no score." };
    }),
);

server.registerPrompt(
  "import_resume",
  {
    title: "Import my resume",
    description: "Turn the resume you uploaded in Anvil into your profile.",
  },
  () => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: [
            "Turn the resume I imported in Anvil into my profile.",
            "",
            "1. Read the imported text with get_resume_import. If there is none, tell me to upload a resume on the Your details page (or paste my resume here) and stop.",
            "2. Read my current profile with get_profile. It may be empty or partly filled in; keep anything I already entered unless the resume clearly has a newer version.",
            "3. Build the complete profile from the resume: contact details, headline, summary, skill groups, every position (title, company, location, dates, accomplishments as separate bullets, technologies), projects, education and spoken languages. Copy facts exactly; don't invent, embellish or 'improve' anything. Fix only obvious text-extraction problems (broken lines, stray characters), and write dates as month and year, with \"Present\" for a current role.",
            "4. Save it with update_profile, then call finish_resume_import.",
            "5. Run check_resume. Give me a short summary of what you imported, anything you couldn't read or weren't sure about, and how many checklist issues it found. Suggest /mcp__anvil__improve_resume to work on them.",
          ].join("\n"),
        },
      },
    ],
  }),
);

// A ready-made prompt: shows up in Claude Code as /mcp__anvil__tailor_resume
server.registerPrompt(
  "tailor_resume",
  {
    title: "Tailor my resume",
    description: "Tailor your master resume to one of your Anvil applications and save it.",
    argsSchema: {
      application: z.string().describe('Application id, or the company name, e.g. "3" or "Acme"'),
    },
  },
  ({ application }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: [
            `Tailor my resume for this Anvil application: ${application}.`,
            "",
            `Follow the resume-builder skill in this project: read ${SKILL}/SKILL.md, ${SKILL}/references/ats-and-keywords.md (Tailoring Strategy) and ${SKILL}/references/bullet-writing-guide.md first. Its .docx/.pdf steps don't apply here; Anvil stores the result.`,
            "",
            "1. Find the application with list_applications (match on id or company), then read it with get_application. If it has no job description, ask me to paste one and save it with update_application.",
            "2. Read my master resume with get_profile, and run match_job on the application to see my starting keyword score and which of the posting's keywords I'm missing.",
            "3. Extract the posting's requirements: required and preferred technologies, domain keywords, seniority signals (mentoring, architecture, cross-team work).",
            "4. Map each requirement to where my profile shows it. Where a skill I list isn't in any bullet, work it into the most relevant one, but only if the bullet's facts already support it.",
            "5. Reorder rather than rewrite: lead the skills with the most relevant group, put the most relevant bullets first in each role, use the posting's terminology where it truthfully describes what I did, and trim roles and projects that don't help. Adjust the headline to the role.",
            "6. Never add technologies, experience, employers, dates or numbers I don't have. If a strong bullet needs a metric I haven't given, ask me rather than guessing.",
            "7. Run check_resume on your draft (pass it as `resume`) and fix what it finds where the facts allow. Run match_job with the draft too. Never add a keyword just to raise the score.",
            "8. Show me what you changed and why, the keyword score before and after, and the posting's requirements my profile doesn't cover. Then save with save_tailored_resume.",
          ].join("\n"),
        },
      },
    ],
  }),
);

server.registerPrompt(
  "improve_resume",
  {
    title: "Improve my resume",
    description: "Review your master resume against the resume-builder skill and rewrite it with you, section by section.",
  },
  () => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: [
            "Help me improve my Anvil master resume.",
            "",
            `Follow the resume-builder skill in this project: read ${SKILL}/SKILL.md and all four files in ${SKILL}/references/ first. Use its "Review my resume" and "Improve/optimize" flows. Its .docx/.pdf steps don't apply here; Anvil stores the result.`,
            "",
            "1. Read my profile with get_profile and run check_resume.",
            "2. Give me a short review: the 3-5 changes that would help most, then the checklist findings grouped by section.",
            "3. Before rewriting, ask me what you need and can't know, role by role: the industry or domain, what kind of data or users the system had, the scale (users, requests, records, team size), and results I can quantify. Ask a few questions at a time, starting with my most recent role.",
            "4. Rewrite the bullets with the XYZ formula (action verb + what + technical context + impact), using only what's in my profile or what I told you. Where I don't know a number, use honest scale words or leave it out; never make one up.",
            "5. Show me the before and after for each role and wait for my OK before saving.",
            "6. Save with update_profile, run check_resume again, and tell me what's left.",
          ].join("\n"),
        },
      },
    ],
  }),
);

await server.connect(new StdioServerTransport());
console.error(`Anvil MCP server ready (database: ${db.getDbPath()})`);
