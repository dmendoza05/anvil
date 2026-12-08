import { data } from "react-router";
import type { Route } from "./+types/route";

import { agentFromForm, AgentUnavailableError, isLocalUser, isSameOrigin } from "~/lib/agents/jobs.server";
import { chatAboutRole, roleChatRequestSchema, type RoleChatReply } from "~/lib/agents/role-chat.server";
import { getAllowEstimates, ValidationError } from "~/lib/db/index.server";

export type RoleChatResult = ({ ok: true } & RoleChatReply) | { ok: false; error: string };

/**
 * POST /api/role-chat: the AI's next reply in the role wizard's chat
 * (role-chat.server.ts). Takes `request` (JSON, see roleChatRequestSchema:
 * the role and the whole conversation) and agent=claude (the default) or
 * agent=<provider id> with model. AI runs only for the local user, and only
 * from Anvil's own pages.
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
    const parsed = roleChatRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ValidationError("Fill in the position's title and company first, and keep messages under 4,000 characters.");
    }
    const agent = await agentFromForm(form, request);
    return { ok: true, ...(await chatAboutRole(parsed.data, agent, getAllowEstimates())) } satisfies RoleChatResult;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AgentUnavailableError) {
      return data<RoleChatResult>({ ok: false, error: error.message }, { status: 400 });
    }
    throw error;
  }
}
