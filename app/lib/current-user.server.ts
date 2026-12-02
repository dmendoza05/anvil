import { getProfile } from "~/lib/db/index.server";

/** Who to show in the sidebar's user menu. Anvil has no accounts. */
export type CurrentUser =
  | { kind: "local" }
  | { kind: "profile"; name: string; email: string | null }
  | { kind: "anonymous" };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/**
 * Opened on this computer (localhost), it's simply the local user. Hosted
 * elsewhere, show the profile's name, since there are no accounts to sign in to.
 * Display only: the hostname comes from the request and isn't used for access.
 */
export function getCurrentUser(request: Request): CurrentUser {
  const host = new URL(request.url).hostname;
  if (LOCAL_HOSTS.has(host) || host.endsWith(".localhost")) return { kind: "local" };
  const profile = getProfile();
  return profile ? { kind: "profile", name: profile.name, email: profile.email ?? null } : { kind: "anonymous" };
}
