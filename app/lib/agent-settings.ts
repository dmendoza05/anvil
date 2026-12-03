/**
 * Agents the user turned off in Settings, kept in a cookie so the server can
 * leave them out too: a turned-off agent's buttons don't show and its runs are
 * refused, even though it's installed.
 */
export type AgentName = "claude" | "openrouter"

export const AGENTS_OFF_COOKIE = "anvil_agents_off"

export function agentsOffFromCookie(header: string | null): Set<AgentName> {
  const value = header?.match(new RegExp(`(?:^|;\\s*)${AGENTS_OFF_COOKIE}=([^;]*)`))?.[1] ?? ""
  return new Set(
    decodeURIComponent(value)
      .split(",")
      .filter((a): a is AgentName => a === "claude" || a === "openrouter"),
  )
}

/** Turns an agent on or off in this browser, for a year. */
export function setAgentEnabled(agent: AgentName, enabled: boolean) {
  const off = agentsOffFromCookie(document.cookie)
  if (enabled) off.delete(agent)
  else off.add(agent)
  document.cookie = `${AGENTS_OFF_COOKIE}=${encodeURIComponent([...off].join(","))}; path=/; max-age=31536000; SameSite=Lax`
}
