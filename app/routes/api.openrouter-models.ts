import { data } from "react-router";
import type { Route } from "./+types/api.openrouter-models";

import { isLocalUser } from "~/lib/agents/jobs.server";
import { getOpenRouterConfig, listOpenRouterModels } from "~/lib/agents/openrouter.server";

/** GET /api/openrouter/models: the OpenRouter models that can use tools, for the model picker. */
export async function loader({ request }: Route.LoaderArgs) {
  if (!isLocalUser(request) || !getOpenRouterConfig()) throw data("Not found", { status: 404 });
  try {
    return { models: await listOpenRouterModels(), error: null };
  } catch {
    return { models: [], error: "Couldn't load OpenRouter's model list. You can still type a model id." };
  }
}
