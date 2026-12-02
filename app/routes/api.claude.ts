import { data } from "react-router";
import type { Route } from "./+types/api.claude";

import {
  canRunClaude,
  getClaudeJob,
  isSameOrigin,
  startClaudeJob,
  type ClaudeJob,
  type ClaudeTask,
} from "~/lib/claude-runner.server";

function view(job: ClaudeJob) {
  const { id, status, steps, result } = job;
  return { id, status, steps, result };
}

export type ClaudeJobView = ReturnType<typeof view>;

/** GET /api/claude?job=<id>: how a run is going. */
export async function loader({ request }: Route.LoaderArgs) {
  if (!(await canRunClaude(request))) throw data("Not found", { status: 404 });
  const job = getClaudeJob(new URL(request.url).searchParams.get("job") ?? "");
  return { job: job ? view(job) : null };
}

/** POST /api/claude: start a run. Takes task=import, or task=tailor with applicationId. */
export async function action({ request }: Route.ActionArgs) {
  if (!(await canRunClaude(request))) throw data("Not found", { status: 404 });
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });

  const form = await request.formData();
  let task: ClaudeTask;
  if (form.get("task") === "import") {
    task = { kind: "import" };
  } else if (form.get("task") === "tailor") {
    const applicationId = Number(form.get("applicationId"));
    if (!Number.isInteger(applicationId) || applicationId <= 0) throw data("Bad application id", { status: 400 });
    task = { kind: "tailor", applicationId };
  } else {
    throw data("Unknown task", { status: 400 });
  }
  return { job: view(startClaudeJob(task)) };
}
