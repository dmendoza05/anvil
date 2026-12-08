import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Profiles: separate workspaces, each with its own SQLite file (its own
 * resume, applications, skills, chats and settings). The list and which one is
 * active live in $DATA_DIR/profiles.json, so the web app and the MCP server
 * agree on it.
 *
 * The first profile ("main") is $DATA_DIR/anvil.sqlite, the file Anvil has
 * always used, so existing data needs no moving. Others are
 * $DATA_DIR/profiles/<id>.sqlite.
 *
 * A process started for one chat or run can be pinned to a profile with
 * ANVIL_PROFILE, so switching in the app doesn't move it to other data.
 */

export const MAIN_PROFILE_ID = "main";

export type ProfileEntry = {
  id: string;
  /** What the user called it; null for the main profile until they name it. */
  name: string | null;
  /** A short second line under the name in the switcher (a role, a goal); null when none. */
  label?: string | null;
  createdAt: string;
};

type Registry = { active: string; profiles: ProfileEntry[] };

export const PROFILE_NAME_MAX = 60;
export const PROFILE_LABEL_MAX = 60;

function dataDir(): string {
  return path.resolve(process.env.DATA_DIR ?? "data");
}

function registryPath(): string {
  return path.join(dataDir(), "profiles.json");
}

function defaultRegistry(): Registry {
  return { active: MAIN_PROFILE_ID, profiles: [{ id: MAIN_PROFILE_ID, name: null, createdAt: new Date(0).toISOString() }] };
}

// getDb() asks for the active profile on every call: re-read the file only when it changed.
const cache = globalThis as unknown as { __anvilProfiles?: { path: string; mtimeMs: number; registry: Registry } };

function readRegistry(): Registry {
  const file = registryPath();
  let mtimeMs: number;
  try {
    mtimeMs = fs.statSync(file).mtimeMs;
  } catch {
    return defaultRegistry();
  }
  const cached = cache.__anvilProfiles;
  if (cached && cached.path === file && cached.mtimeMs === mtimeMs) return cached.registry;

  let registry = defaultRegistry();
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Registry>;
    const profiles = Array.isArray(parsed.profiles)
      ? parsed.profiles.filter((p): p is ProfileEntry => typeof p?.id === "string" && /^[a-z0-9-]+$/.test(p.id))
      : [];
    if (!profiles.some((p) => p.id === MAIN_PROFILE_ID)) profiles.unshift(defaultRegistry().profiles[0]);
    const active = profiles.some((p) => p.id === parsed.active) ? (parsed.active as string) : MAIN_PROFILE_ID;
    registry = { active, profiles };
  } catch {
    // A damaged file falls back to the main profile rather than locking the user out.
  }
  cache.__anvilProfiles = { path: file, mtimeMs, registry };
  return registry;
}

function writeRegistry(registry: Registry) {
  const file = registryPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Write then rename, so another process never reads half a file.
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(registry, null, 2));
  fs.renameSync(tmp, file);
  cache.__anvilProfiles = undefined;
}

export function listProfiles(): ProfileEntry[] {
  return readRegistry().profiles;
}

/** The profile this process works on: the pinned one (ANVIL_PROFILE), else the active one. */
export function getActiveProfileId(): string {
  const pinned = process.env.ANVIL_PROFILE;
  if (pinned && readRegistry().profiles.some((p) => p.id === pinned)) return pinned;
  return readRegistry().active;
}

/** Where a profile's database lives. */
export function profileDbPath(id: string): string {
  return id === MAIN_PROFILE_ID ? path.join(dataDir(), "anvil.sqlite") : path.join(dataDir(), "profiles", `${id}.sqlite`);
}

function cleanName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) throw new Error("Give the profile a name.");
  return trimmed.slice(0, PROFILE_NAME_MAX);
}

function cleanLabel(label: string): string | null {
  return label.trim().replace(/\s+/g, " ").slice(0, PROFILE_LABEL_MAX) || null;
}

/** Adds a profile (an empty database, made on first use) and returns it. Doesn't switch to it. */
export function createProfile(name: string, label = ""): ProfileEntry {
  const registry = readRegistry();
  const entry: ProfileEntry = {
    id: randomUUID().slice(0, 8),
    name: cleanName(name),
    label: cleanLabel(label),
    createdAt: new Date().toISOString(),
  };
  writeRegistry({ ...registry, profiles: [...registry.profiles, entry] });
  return entry;
}

export function switchProfile(id: string) {
  const registry = readRegistry();
  if (!registry.profiles.some((p) => p.id === id)) throw new Error("That profile doesn't exist.");
  if (registry.active !== id) writeRegistry({ ...registry, active: id });
}

/**
 * Back to a fresh install's registry: only the main profile, unnamed and active.
 * Returns the profiles it dropped, whose database files the caller deletes.
 */
export function resetProfiles(): ProfileEntry[] {
  const removed = readRegistry().profiles.filter((p) => p.id !== MAIN_PROFILE_ID);
  writeRegistry(defaultRegistry());
  return removed;
}

/** Renames a profile and sets its secondary label (empty clears it). */
export function renameProfile(id: string, name: string, label: string) {
  const registry = readRegistry();
  if (!registry.profiles.some((p) => p.id === id)) throw new Error("That profile doesn't exist.");
  const clean = cleanName(name);
  writeRegistry({
    ...registry,
    profiles: registry.profiles.map((p) => (p.id === id ? { ...p, name: clean, label: cleanLabel(label) } : p)),
  });
}
