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
const APPLICATION_TASKS = ["tailor", "cover-letter", "cover-letter-hints"] as const;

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
 * POST /api/claude: start a run. Takes task=import, or task=tailor,
 * task=cover-letter or task=cover-letter-hints with applicationId; and agent=claude (the default), or
 * agent=<provider id> (openai, ollama…) with model.
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });

  const form = await request.formData();
  let task: AgentTask;
  if (form.get("task") === "import") {
    task = { kind: "import" };
  } else if (APPLICATION_TASKS.includes(form.get("task") as (typeof APPLICATION_TASKS)[number])) {
    const applicationId = Number(form.get("applicationId"));
    if (!Number.isInteger(applicationId) || applicationId <= 0) throw data("Bad application id", { status: 400 });
    task = { kind: form.get("task") as (typeof APPLICATION_TASKS)[number], applicationId };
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
