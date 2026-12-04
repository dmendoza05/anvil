import { data } from "react-router";
import type { Route } from "./+types/route";

import { isLocalUser } from "~/lib/agents/jobs.server";
import { isProviderId, PROVIDERS } from "~/lib/agents/providers";
import { getProviderConfig, listProviderModels } from "~/lib/agents/providers.server";

/**
 * GET /api/models/:provider: a provider's models, for the model pickers.
 * OpenRouter's are the ones that can use tools, with prices.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const id = params.provider;
  if (!isLocalUser(request) || !isProviderId(id)) throw data("Not found", { status: 404 });
  // Ollama can list its models before one is picked: that's how you pick one.
  if (id !== "ollama" && !getProviderConfig(id)) throw data("Not found", { status: 404 });
  try {
    return { models: await listProviderModels(id), error: null };
  } catch {
    return {
      models: [],
      error:
        id === "ollama"
          ? "Couldn't reach Ollama to list its models. Is it running? You can still type a model name."
          : `Couldn't load ${PROVIDERS[id].name}'s model list. You can still type a model id.`,
    };
  }
}
