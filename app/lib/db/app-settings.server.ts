import { getDb } from "./client.server";
import { DEFAULT_LANGUAGE, isLanguage, type Language } from "../i18n/languages";
import { isTimeZone, type TimeZoneSetting } from "../locale";
import { TARGET_ROLE_MAX } from "../target-role";
import { DEFAULT_LIST_LAYOUT, isListLayout, type ListLayout } from "../application-list";
import { DEFAULT_CHAT_BUTTONS, isChatBubble, isChatButtons, type ChatBubble, type ChatButtons } from "../chat-buttons";
import { DEFAULT_CHAT_SETTINGS, isChatModel, isChatWriteTool, type ChatSettings } from "../chat-settings";

// Settings for this Anvil, stored with the data rather than in a cookie, so the
// web app, background agent runs and the MCP server agree on them. Relative
// imports only: the MCP server loads the db layer outside Vite.

type Key = "timezone" | "timezone_detected" | "language" | "estimate_numbers" | "target_role" | "chat_buttons" | "chat_bubble" | "status_layout"
  | "chat_model" | "chat_short_answers" | "chat_minimal_actions" | "chat_auto_allow";

/**
 * The settings the user picks (Settings → General, the chat's options, the
 * interface language): what Danger zone → Reset settings clears. Not the role
 * picked in onboarding (that's data) or the detected timezone (Anvil's own).
 */
export const USER_SETTING_KEYS = [
  "timezone",
  "language",
  "estimate_numbers",
  "chat_buttons",
  "chat_bubble",
  "status_layout",
  "chat_model",
  "chat_short_answers",
  "chat_minimal_actions",
  "chat_auto_allow",
] as const satisfies readonly Key[];

function read(key: Key): string | null {
  const row = getDb().prepare("SELECT value FROM app_settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

function write(key: Key, value: string | null) {
  if (value === null) getDb().prepare("DELETE FROM app_settings WHERE key = ?").run(key);
  else
    getDb()
      .prepare("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
      .run(key, value);
}

/** The timezone setting, and the zone in use. */
export function getTimeZoneSetting(): TimeZoneSetting {
  const stored = read("timezone");
  const zone = isTimeZone(stored) ? stored : null;
  const reported = read("timezone_detected");
  const detected = isTimeZone(reported) ? reported : null;
  return {
    mode: zone ? "manual" : "auto",
    zone,
    detected,
    effective: zone ?? detected ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

/** The zone dates are shown and grouped by day in. */
export function getTimeZone(): string {
  return getTimeZoneSetting().effective;
}

/** Pick a zone, or null to follow the browser again. */
export function setTimeZone(zone: string | null) {
  if (zone !== null && !isTimeZone(zone)) throw new Error(`Unknown timezone: ${zone}`);
  write("timezone", zone);
}

/** The browser's zone, for auto mode. */
export function setDetectedTimeZone(zone: string) {
  if (!isTimeZone(zone)) throw new Error(`Unknown timezone: ${zone}`);
  write("timezone_detected", zone);
}

/** The interface language. AI agents write in it too. */
export function getLanguage(): Language {
  const value = read("language");
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

export function setLanguage(language: Language) {
  write("language", language === DEFAULT_LANGUAGE ? null : language);
}

/**
 * Whether agents may estimate a number (team size, users, a percentage) the
 * user hasn't given, when a bullet needs one. Off by default: they ask, or
 * leave the number out. On, they estimate conservatively and say which
 * numbers they estimated, so the user can check them.
 */
export function getAllowEstimates(): boolean {
  return read("estimate_numbers") === "1";
}

export function setAllowEstimates(allow: boolean) {
  write("estimate_numbers", allow ? "1" : null);
}

/** Which "Chat with Claude" buttons show: the header one, the corner one, or both (the default). */
export function getChatButtons(): ChatButtons {
  const value = read("chat_buttons");
  return isChatButtons(value) ? value : DEFAULT_CHAT_BUTTONS;
}

export function setChatButtons(buttons: ChatButtons) {
  write("chat_buttons", buttons === DEFAULT_CHAT_BUTTONS ? null : buttons);
}

/** When the corner chat button shows; null when never picked (see chatBubbleRule). */
export function getChatBubble(): ChatBubble | null {
  const value = read("chat_bubble");
  return isChatBubble(value) ? value : null;
}

export function setChatBubble(bubble: ChatBubble) {
  write("chat_bubble", bubble);
}

/** How chats with Claude run (the chat panel's Settings tab). */
export function getChatSettings(): ChatSettings {
  const model = read("chat_model");
  const short = read("chat_short_answers");
  const minimal = read("chat_minimal_actions");
  let autoAllow: ChatSettings["autoAllow"] = [];
  try {
    const parsed: unknown = JSON.parse(read("chat_auto_allow") ?? "[]");
    if (Array.isArray(parsed)) autoAllow = parsed.filter(isChatWriteTool);
  } catch {
    // A broken value means nothing is allowed without asking.
  }
  return {
    model: isChatModel(model) ? model : DEFAULT_CHAT_SETTINGS.model,
    shortAnswers: short === null ? DEFAULT_CHAT_SETTINGS.shortAnswers : short === "1",
    minimalActions: minimal === null ? DEFAULT_CHAT_SETTINGS.minimalActions : minimal === "1",
    autoAllow,
  };
}

/** Changes the given chat settings; the rest stay. Unset when back at the default. */
export function setChatSettings(next: Partial<ChatSettings>) {
  const flag = (value: boolean, fallback: boolean) => (value === fallback ? null : value ? "1" : "0");
  if (next.model !== undefined) write("chat_model", next.model === DEFAULT_CHAT_SETTINGS.model ? null : next.model);
  if (next.shortAnswers !== undefined) write("chat_short_answers", flag(next.shortAnswers, DEFAULT_CHAT_SETTINGS.shortAnswers));
  if (next.minimalActions !== undefined) write("chat_minimal_actions", flag(next.minimalActions, DEFAULT_CHAT_SETTINGS.minimalActions));
  if (next.autoAllow !== undefined) {
    const tools = [...new Set(next.autoAllow.filter(isChatWriteTool))];
    write("chat_auto_allow", tools.length ? JSON.stringify(tools) : null);
  }
}

/** The layout status pages open in, list or grid (Settings → General). */
export function getStatusLayout(): ListLayout {
  const value = read("status_layout");
  return isListLayout(value) ? value : DEFAULT_LIST_LAYOUT;
}

export function setStatusLayout(layout: ListLayout) {
  write("status_layout", layout === DEFAULT_LIST_LAYOUT ? null : layout);
}

/** The role or job the user is looking for, from onboarding; null when they haven't said. */
export function getTargetRole(): string | null {
  return read("target_role");
}

/** Saves the role the user is looking for; empty clears it. */
export function setTargetRole(role: string) {
  const clean = role.trim().replace(/\s+/g, " ").slice(0, TARGET_ROLE_MAX);
  write("target_role", clean || null);
}

