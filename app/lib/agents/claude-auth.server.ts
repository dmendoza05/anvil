/**
 * Claude Code's sign-in, for the chat panel: whether the `claude` command on
 * this computer is signed in, and signing in from the app with
 * `claude auth login`, which opens the sign-in page in the browser. Claude Code
 * keeps the credentials itself; Anvil never sees them.
 */
import { execFile, spawn, type ChildProcess } from "node:child_process";

export type ClaudeAuth = {
  loggedIn: boolean;
  /** How it's signed in, e.g. "claude.ai" or an API key. */
  method: string | null;
  email: string | null;
  /** The Claude plan, e.g. "pro" or "max", when signed in with a subscription. */
  plan: string | null;
};

export type ClaudeLogin = {
  status: "idle" | "waiting" | "done" | "failed";
  /** The sign-in page, in case the browser didn't open by itself. */
  url: string | null;
  /** Claude Code's last output, shown when signing in fails. */
  message: string | null;
};

const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;

export function getClaudeAuth(): Promise<ClaudeAuth> {
  return new Promise((resolve) => {
    execFile("claude", ["auth", "status", "--json"], { timeout: 10_000 }, (_error, stdout) => {
      // `claude auth status` exits non-zero when signed out but still prints the JSON.
      try {
        const status = JSON.parse(stdout) as Record<string, unknown>;
        const text = (value: unknown) => (typeof value === "string" && value ? value : null);
        resolve({
          loggedIn: status.loggedIn === true,
          method: text(status.authMethod),
          email: text(status.email),
          plan: text(status.subscriptionType),
        });
      } catch {
        resolve({ loggedIn: false, method: null, email: null, plan: null });
      }
    });
  });
}

type LoginState = ClaudeLogin & { child: ChildProcess | null };

// Kept on globalThis so a dev-server reload doesn't lose a sign-in in progress.
const g = globalThis as { __anvilClaudeLogin?: LoginState };
const state = (g.__anvilClaudeLogin ??= { status: "idle", url: null, message: null, child: null });

export function getClaudeLogin(): ClaudeLogin {
  const { status, url, message } = state;
  return { status, url, message };
}

/** Starts `claude auth login` (Claude subscription), or returns the sign-in already in progress. */
export function startClaudeLogin(): ClaudeLogin {
  if (state.status === "waiting" && state.child) return getClaudeLogin();

  Object.assign(state, { status: "waiting", url: null, message: null });
  const child = spawn("claude", ["auth", "login", "--claudeai"], { stdio: ["pipe", "pipe", "pipe"] });
  state.child = child;

  let output = "";
  const onOutput = (chunk: string) => {
    output = (output + chunk).slice(-4000);
    state.url ??= chunk.match(/https:\/\/\S+/)?.[0] ?? null;
  };
  child.stdout.setEncoding("utf8").on("data", onOutput);
  child.stderr.setEncoding("utf8").on("data", onOutput);

  const timer = setTimeout(() => child.kill(), LOGIN_TIMEOUT_MS);
  const finish = (status: "done" | "failed", message: string | null) => {
    clearTimeout(timer);
    if (state.child !== child) return;
    Object.assign(state, { status, message, child: null });
  };
  child.on("error", (error) => finish("failed", `Couldn't start Claude Code: ${error.message}`));
  child.on("close", (code) => {
    const last = output.trim().split("\n").filter(Boolean).at(-1) ?? null;
    finish(code === 0 ? "done" : "failed", code === 0 ? null : last ?? "Signing in didn't finish.");
  });
  return getClaudeLogin();
}

/**
 * Some sign-in flows show a code on the web page to paste back into Claude
 * Code. This passes it on.
 */
export function sendClaudeLoginCode(code: string): boolean {
  const child = state.child;
  if (state.status !== "waiting" || !child?.stdin?.writable) return false;
  child.stdin.write(code.trim() + "\n");
  return true;
}

export function cancelClaudeLogin() {
  const child = state.child;
  Object.assign(state, { status: "idle", url: null, message: null, child: null });
  child?.kill();
}
