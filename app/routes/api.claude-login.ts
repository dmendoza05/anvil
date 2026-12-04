import { data } from "react-router";
import type { Route } from "./+types/api.claude-login";

import { getAvailableAgents, isLocalUser, isSameOrigin } from "~/lib/agents/jobs.server";
import {
  cancelClaudeLogin,
  getClaudeAuth,
  getClaudeLogin,
  sendClaudeLoginCode,
  startClaudeLogin,
} from "~/lib/agents/claude-auth.server";

/**
 * Claude Code's sign-in, for the chat panel. Local user only.
 *
 * GET  /api/claude/login   whether Claude Code is signed in, and any sign-in in progress
 * POST /api/claude/login   intent=start | code (with code) | cancel
 */
async function requireClaude(request: Request) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  if (!(await getAvailableAgents(request)).claude) throw data("Claude Code isn't installed or is turned off", { status: 400 });
}

async function view() {
  return { auth: await getClaudeAuth(), login: getClaudeLogin() };
}

export type ClaudeLoginView = Awaited<ReturnType<typeof view>>;

export async function loader({ request }: Route.LoaderArgs) {
  await requireClaude(request);
  return view();
}

export async function action({ request }: Route.ActionArgs) {
  await requireClaude(request);
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });
  const form = await request.formData();
  switch (form.get("intent")) {
    case "start":
      startClaudeLogin();
      break;
    case "code": {
      const code = String(form.get("code") ?? "").trim();
      if (!code || code.length > 2000) throw data("Paste the code from the sign-in page", { status: 400 });
      sendClaudeLoginCode(code);
      break;
    }
    case "cancel":
      cancelClaudeLogin();
      break;
    default:
      throw data("Unknown intent", { status: 400 });
  }
  return view();
}
