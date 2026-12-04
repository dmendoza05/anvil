import type { Route } from "./+types/route";

import { isLocalUser } from "~/lib/agents/jobs.server";
import { getClaudeInstall } from "~/lib/agents/claude-code.server";
import { PROVIDER_IDS, type ProviderId } from "~/lib/agents/providers";
import { getProviderConfig } from "~/lib/agents/providers.server";

export type ClaudeStatus = {
  /** Anvil is open on the computer it runs on. */
  local: boolean;
  /** Claude Code is installed there. Only told to the local user; null otherwise. */
  installed: boolean | null;
  version: string | null;
  /** The API providers that are set up (never their keys). Local user only. */
  providers: ProviderId[];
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
    return { local: false, installed: null, version: null, providers: [], canRun: false };
  }
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const { installed, version } = await getClaudeInstall({ refresh });
  const providers = PROVIDER_IDS.filter((id) => getProviderConfig(id) !== null);
  return { local: true, installed, version, providers, canRun: installed || providers.length > 0 };
}
