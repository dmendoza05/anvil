import { data } from "react-router";
import type { Route } from "./+types/route";

import { agentFromForm, AgentUnavailableError, isLocalUser, isSameOrigin } from "~/lib/agents/jobs.server";
import { rewordBullet, rewordRequestSchema, type Rewording } from "~/lib/agents/role-bullets.server";
import { getAllowEstimates, ValidationError } from "~/lib/db/index.server";

export type RewordResult = ({ ok: true } & Rewording) | { ok: false; error: string };

/**
 * POST /api/reword-bullet: versions of one bullet, reworded by an AI agent, for
 * the role wizard (role-bullets.server.ts). Takes `request` (JSON, see
 * rewordRequestSchema) and agent=claude (the default) or agent=<provider id>
 * with model. AI runs only for the local user, and only from Anvil's own pages.
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });

  const form = await request.formData();
  try {
    let raw: unknown;
    try {
      raw = JSON.parse(String(form.get("request") ?? ""));
    } catch {
      raw = null;
    }
    const parsed = rewordRequestSchema.safeParse(raw);
    if (!parsed.success) throw new ValidationError("Fill in the position's title and company, and write the bullet first.");
    const agent = await agentFromForm(form, request);
    return { ok: true, ...(await rewordBullet(parsed.data, agent, getAllowEstimates())) } satisfies RewordResult;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AgentUnavailableError) {
      return data<RewordResult>({ ok: false, error: error.message }, { status: 400 });
    }
    throw error;
  }
}
