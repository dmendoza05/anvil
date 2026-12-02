import type { Route } from "./+types/api.claude-status";

import { getClaudeInstall } from "~/lib/claude-runner.server";
import { getCurrentUser } from "~/lib/current-user.server";

export type ClaudeStatus = {
  /** Anvil is open on the computer it runs on. */
  local: boolean;
  /** Claude Code is installed there. Only told to the local user; null otherwise. */
  installed: boolean | null;
  version: string | null;
  /** The "Ask Claude" buttons can be shown. */
  canRun: boolean;
};

/**
 * GET /api/claude/status: whether this browser can use the Claude Code buttons.
 * ?refresh=1 looks for Claude Code again instead of using the cached answer, so
 * installing it while Anvil runs is picked up. Checked on startup (BootScreen).
 */
export async function loader({ request }: Route.LoaderArgs): Promise<ClaudeStatus> {
  if (getCurrentUser(request).kind !== "local") {
    return { local: false, installed: null, version: null, canRun: false };
  }
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const { installed, version } = await getClaudeInstall({ refresh });
  return { local: true, installed, version, canRun: installed };
}
