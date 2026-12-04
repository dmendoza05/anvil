import { data } from "react-router";
import type { Route } from "./+types/route";

import {
  getAgentJob,
  getAvailableAgents,
  isLocalUser,
  isSameOrigin,
  startAgentJob,
  type AgentChoice,
  type AgentJob,
  type AgentTask,
} from "~/lib/agents/jobs.server";
import { isModelId, isProviderId, PROVIDERS } from "~/lib/agents/providers";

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
 * POST /api/claude: start a run. Takes task=import, or task=tailor with
 * applicationId; and agent=claude (the default), or agent=<provider id> (openai,
 * ollama…) with model.
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });

  const form = await request.formData();
  let task: AgentTask;
  if (form.get("task") === "import") {
    task = { kind: "import" };
  } else if (form.get("task") === "tailor") {
    const applicationId = Number(form.get("applicationId"));
    if (!Number.isInteger(applicationId) || applicationId <= 0) throw data("Bad application id", { status: 400 });
    task = { kind: "tailor", applicationId };
  } else {
    throw data("Unknown task", { status: 400 });
  }

  const available = await getAvailableAgents(request);
  let agent: AgentChoice;
  const requested = form.get("agent");
  if (isProviderId(requested)) {
    const provider = available.providers.find((p) => p.id === requested);
    if (!provider) throw data(`${PROVIDERS[requested].name} isn't set up`, { status: 400 });
    const model = String(form.get("model") ?? "").trim() || provider.defaultModel;
    if (!isModelId(model)) throw data("Bad model id", { status: 400 });
    agent = { kind: "provider", provider: requested, model };
  } else {
    if (!available.claude) throw data("Claude Code isn't installed", { status: 400 });
    agent = { kind: "claude" };
  }
  return { job: view(startAgentJob(task, agent)) };
}
