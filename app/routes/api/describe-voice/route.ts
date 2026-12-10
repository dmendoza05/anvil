import { data } from "react-router";
import type { Route } from "./+types/route";

import { agentFromForm, AgentUnavailableError, isLocalUser, isSameOrigin } from "~/lib/agents/jobs.server";
import { describeVoice, voiceRequestSchema } from "~/lib/agents/voice.server";
import { ValidationError } from "~/lib/db/index.server";

export type DescribeVoiceResult = { ok: true; traits: string[] } | { ok: false; error: string };

/**
 * POST /api/describe-voice: traits of the user's writing style, described by an
 * AI agent from their writing sample, for About you (voice.server.ts). Takes
 * `sample` and agent=claude (the default) or agent=<provider id> with model.
 * Nothing is saved. AI runs only for the local user, and only from Anvil's own pages.
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });

  const form = await request.formData();
  try {
    const parsed = voiceRequestSchema.safeParse({ sample: form.get("sample") ?? "" });
    if (!parsed.success) throw new ValidationError("Add a writing sample first.");
    const agent = await agentFromForm(form, request);
    return { ok: true, traits: await describeVoice(parsed.data.sample, agent) } satisfies DescribeVoiceResult;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AgentUnavailableError) {
      return data<DescribeVoiceResult>({ ok: false, error: error.message }, { status: 400 });
    }
    throw error;
  }
}
