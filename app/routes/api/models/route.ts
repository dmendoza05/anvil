import { data } from "react-router";
import type { Route } from "./+types/route";

import { isLocalUser } from "~/lib/agents/jobs.server";
import { isProviderId, PROVIDERS } from "~/lib/agents/providers";
import { getProviderConfig, listProviderModels } from "~/lib/agents/providers.server";
import { getLanguage } from "~/lib/db/index.server";
import { createTranslator } from "~/lib/i18n";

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
    const t = createTranslator(getLanguage());
    return {
      models: [],
      error: id === "ollama" ? t("models.ollamaUnreachable") : t("models.listFailed", { name: PROVIDERS[id].name }),
    };
  }
}
