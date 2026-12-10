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
import { releaseDraftPiece } from "~/lib/db/index.server";
import { COVER_LETTER_LIMITS } from "~/lib/cover-letter";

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
 * POST /api/claude: start a run. Takes task=import, or task=cover-letter-base with an optional piece and request, or task=tailor,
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
    // One piece to redraft ("opening", "closing" or an achievement id), even if the user edited it.
    // What the user asked to change in it, in their words.
    const piece = field(form, "piece", 64);
    const ask = piece && field(form, "request", COVER_LETTER_LIMITS.answer);
    if (piece === "extra" && !ask) throw data("Say what this paragraph should say.", { status: 400 });
    if (piece) releaseDraftPiece(piece);
    task = { kind: "cover-letter-base", ...(piece && { piece }), ...(ask && { request: ask }) };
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
