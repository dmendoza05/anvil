import { data } from "react-router";
import type { Route } from "./+types/route";

import {
  agentFromForm,
  AgentUnavailableError,
  getAgentJob,
  isLocalUser,
  isSameOrigin,
  startAgentJob,
  type AgentChoice,
  type AgentJob,
  type AgentTask,
} from "~/lib/agents/jobs.server";

/** The tasks that work on one application. */
const APPLICATION_TASKS = ["tailor", "cover-letter", "cover-letter-hints", "cover-letter-revise"] as const;

/** A form field as bounded text, or null when it's empty. */
function field(form: FormData, name: string, max: number): string | null {
  const value = String(form.get(name) ?? "").trim();
  if (value.length > max) throw data(`${name} is too long`, { status: 400 });
  return value || null;
}

function view(job: AgentJob) {
  const { id, agent, status, steps, result } = job;
  return { id, agent, status, steps, result };
}

export type AgentJobView = ReturnType<typeof view>;

/** GET /api/claude?job=<id>: how a run is going. */
export function loader({ request }: Route.LoaderArgs) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  const job = getAgentJob(new URL(request.url).searchParams.get("job") ?? "");
  return { job: job ? view(job) : null };
}

/**
 * POST /api/claude: start a run. Takes task=import or task=cover-letter-base, or task=tailor,
 * task=cover-letter or task=cover-letter-hints with applicationId, or
 * task=cover-letter-revise with applicationId, paragraph, issue, excerpt and answer; and agent=claude (the default), or
 * agent=<provider id> (openai, ollama…) with model.
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });

  const form = await request.formData();
  let task: AgentTask;
  if (form.get("task") === "import") {
    task = { kind: "import" };
  } else if (form.get("task") === "cover-letter-base") {
    task = { kind: "cover-letter-base" };
  } else if (APPLICATION_TASKS.includes(form.get("task") as (typeof APPLICATION_TASKS)[number])) {
    const applicationId = Number(form.get("applicationId"));
    if (!Number.isInteger(applicationId) || applicationId <= 0) throw data("Bad application id", { status: 400 });
    const kind = form.get("task") as (typeof APPLICATION_TASKS)[number];
    if (kind === "cover-letter-revise") {
      const paragraph = Number(form.get("paragraph"));
      const issue = field(form, "issue", 600);
      if (!Number.isInteger(paragraph) || paragraph < 0 || !issue) throw data("Bad revision", { status: 400 });
      task = { kind, applicationId, paragraph, issue, excerpt: field(form, "excerpt", 600), answer: field(form, "answer", 1000) };
    } else {
      task = { kind, applicationId };
    }
  } else {
    throw data("Unknown task", { status: 400 });
  }

  let agent: AgentChoice;
  try {
    agent = await agentFromForm(form, request);
  } catch (error) {
    if (error instanceof AgentUnavailableError) throw data(error.message, { status: 400 });
    throw error;
  }
  return { job: view(startAgentJob(task, agent)) };
}
