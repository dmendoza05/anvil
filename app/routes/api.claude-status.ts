import type { Route } from "./+types/api.claude-status";

import { isLocalUser } from "~/lib/agents/jobs.server";
import { getClaudeInstall } from "~/lib/agents/claude-code.server";
import { getOpenRouterConfig } from "~/lib/agents/openrouter.server";

export type ClaudeStatus = {
  /** Anvil is open on the computer it runs on. */
  local: boolean;
  /** Claude Code is installed there. Only told to the local user; null otherwise. */
  installed: boolean | null;
  version: string | null;
  /** An OpenRouter API key is set (never the key itself). Local user only. */
  openrouter: boolean;
  /** Some agent can run, so the "Ask Claude" buttons can be shown. */
  canRun: boolean;
};

/**
 * GET /api/claude/status: whether this browser can use the agent buttons.
 * ?refresh=1 looks for Claude Code again instead of using the cached answer, so
 * installing it while Anvil runs is picked up. Checked on startup (BootScreen).
 */
export async function loader({ request }: Route.LoaderArgs): Promise<ClaudeStatus> {
  if (!isLocalUser(request)) {
    return { local: false, installed: null, version: null, openrouter: false, canRun: false };
  }
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const { installed, version } = await getClaudeInstall({ refresh });
  const openrouter = getOpenRouterConfig() !== null;
  return { local: true, installed, version, openrouter, canRun: installed || openrouter };
}
