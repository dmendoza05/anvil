/**
 * Runs Claude Code (`claude -p`) on this computer for the "Ask Claude" buttons,
 * so the user doesn't have to type the /mcp__anvil__… commands in a terminal.
 *
 * Only for the local user (see canRunClaude), and locked down: the server picks
 * the prompt, Claude gets only the Anvil tools that task needs (TOOLS) and read
 * access to the resume-builder skill, and anything else is refused without
 * asking (permission mode dontAsk).
 */
import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

import { importResumePrompt, tailorResumePrompt } from "~/lib/claude-prompts";
import { getCurrentUser } from "~/lib/current-user.server";

export type ClaudeTask = { kind: "import" } | { kind: "tailor"; applicationId: number };

export type ClaudeJob = {
  id: string;
  key: string;
  status: "running" | "done" | "failed";
  /** Short, human labels for what Claude has done so far. */
  steps: string[];
  /** Claude's final message, or why the run failed. */
  result: string | null;
  startedAt: number;
};

const TIMEOUT_MS = 10 * 60 * 1000;
const KEEP_FINISHED_MS = 60 * 60 * 1000;

// Kept on globalThis so dev-server reloads don't lose runs in progress.
const store = ((globalThis as { __anvilClaudeJobs?: Map<string, ClaudeJob> }).__anvilClaudeJobs ??= new Map());

export type ClaudeInstall = { installed: boolean; version: string | null };

let install: Promise<ClaudeInstall> | undefined;

/**
 * Whether the `claude` command is on this machine (never in the Docker image),
 * and its version. Checked once and cached, without blocking the server; pass
 * refresh to look again (say, after installing Claude Code while Anvil runs).
 */
export function getClaudeInstall({ refresh = false } = {}): Promise<ClaudeInstall> {
  if (refresh || !install) {
    install = new Promise((resolve) => {
      execFile("claude", ["--version"], { timeout: 10_000 }, (error, stdout) => {
        // "2.1.334 (Claude Code)" -> "2.1.334"
        resolve(error ? { installed: false, version: null } : { installed: true, version: stdout.trim().split(/\s+/)[0] || null });
      });
    });
  }
  return install;
}

/** The buttons are offered only to someone using Anvil on this computer who has Claude Code. */
export async function canRunClaude(request: Request): Promise<boolean> {
  return getCurrentUser(request).kind === "local" && (await getClaudeInstall()).installed;
}

/**
 * Refuses requests made by other websites. A page elsewhere can make your browser
 * POST to localhost, but the browser always says where the request came from.
 */
export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return false;
  const origin = request.headers.get("Origin");
  return origin !== null && origin === new URL(request.url).origin;
}

const HEADLESS_NOTE = [
  "",
  "You are running from a button in the Anvil app, not in a chat: I can't answer questions until you finish.",
  "Don't ask me anything. Where you would ask, make the safe choice (leave a number out rather than guess, keep what's already there) and list what you need from me in your final message.",
  "Save your work with the tools before you finish. Keep the final message short: what you changed and what's left for me.",
  "Anvil shows the final message as plain text, so write it without Markdown (no **bold**, no # headings); simple \"- \" lists are fine.",
  "I can't reply to you here: phrase what you need from me as things I can add in Anvil myself, or ask about in Claude Code.",
].join("\n");

function taskKey(task: ClaudeTask): string {
  return task.kind === "tailor" ? `tailor:${task.applicationId}` : task.kind;
}

/**
 * The Anvil tools each run may use; everything else is refused. A tailoring run
 * has no update_profile, so it can only save to the application, never change
 * the master resume.
 */
const TOOLS: Record<ClaudeTask["kind"], string[]> = {
  import: ["get_resume_import", "get_profile", "update_profile", "finish_resume_import", "check_resume"],
  tailor: ["list_applications", "get_application", "get_profile", "match_job", "check_resume", "save_tailored_resume"],
};

function allowedTools(task: ClaudeTask): string {
  const anvil = TOOLS[task.kind].map((name) => `mcp__anvil__${name}`);
  return [...anvil, "Read(./.claude/skills/**)"].join(",");
}

function promptFor(task: ClaudeTask): string {
  const base = task.kind === "tailor" ? tailorResumePrompt(String(task.applicationId)) : importResumePrompt();
  return base + "\n" + HEADLESS_NOTE;
}

const STEP_LABELS: Record<string, string> = {
  get_resume_import: "Reading your uploaded resume",
  get_profile: "Reading your profile",
  update_profile: "Saving your profile",
  finish_resume_import: "Finishing the import",
  check_resume: "Checking the resume",
  list_applications: "Finding the application",
  get_application: "Reading the job description",
  match_job: "Scoring keyword match",
  save_tailored_resume: "Saving the tailored resume",
  update_application: "Updating the application",
};

function stepLabel(tool: string): string {
  if (tool === "Read") return "Reading the resume-writing guide";
  const name = tool.replace(/^mcp__anvil__/, "");
  return STEP_LABELS[name] ?? name.replace(/_/g, " ");
}

function prune() {
  const now = Date.now();
  for (const [id, job] of store) {
    if (job.status !== "running" && now - job.startedAt > KEEP_FINISHED_MS) store.delete(id);
  }
}

export function getClaudeJob(id: string): ClaudeJob | undefined {
  return store.get(id);
}

/** The run in progress for this task, if any. */
export function findRunningJob(task: ClaudeTask): ClaudeJob | undefined {
  const key = taskKey(task);
  for (const job of store.values()) {
    if (job.key === key && job.status === "running") return job;
  }
}

/** Starts a run, or returns the one already running for the same task. */
export function startClaudeJob(task: ClaudeTask): ClaudeJob {
  prune();
  const running = findRunningJob(task);
  if (running) return running;
  const key = taskKey(task);

  const job: ClaudeJob = { id: randomUUID(), key, status: "running", steps: [], result: null, startedAt: Date.now() };
  store.set(job.id, job);

  const root = process.cwd();
  const child = spawn(
    "claude",
    [
      "-p",
      "--output-format=stream-json",
      "--verbose",
      "--no-session-persistence",
      `--mcp-config=${path.join(root, ".mcp.json")}`,
      "--strict-mcp-config",
      "--tools=Read",
      `--allowedTools=${allowedTools(task)}`,
      "--permission-mode=dontAsk",
    ],
    { cwd: root, stdio: ["pipe", "pipe", "pipe"] },
  );
  child.stdin.end(promptFor(task));

  const finish = (status: "done" | "failed", result: string) => {
    if (job.status !== "running") return;
    job.status = status;
    job.result = result;
    clearTimeout(timer);
  };
  const timer = setTimeout(() => {
    child.kill();
    finish("failed", "Claude took longer than 10 minutes, so Anvil stopped it. Try again, or run the command in Claude Code.");
  }, TIMEOUT_MS);

  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) handleEvent(line);
    }
  });

  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr = (stderr + chunk).slice(-2000);
  });

  function handleEvent(line: string) {
    let event: any;
    try {
      event = JSON.parse(line);
    } catch {
      return;
    }
    if (event.type === "assistant") {
      for (const part of event.message?.content ?? []) {
        if (part.type !== "tool_use") continue;
        const label = stepLabel(String(part.name));
        if (job.steps.at(-1) !== label) job.steps.push(label);
      }
    } else if (event.type === "result") {
      const text = typeof event.result === "string" ? event.result.trim() : "";
      if (event.is_error || event.subtype !== "success") {
        finish("failed", text || "Claude stopped before finishing.");
      } else {
        finish("done", text || "Done.");
      }
    }
  }

  child.on("error", (err) => finish("failed", `Couldn't start Claude Code: ${err.message}`));
  child.on("close", (code) => {
    finish(
      "failed",
      code === 0
        ? "Claude finished without a summary."
        : `Claude Code exited with an error${stderr.trim() ? `: ${stderr.trim().split("\n").at(-1)}` : "."} If it asks you to log in, run \`claude\` in a terminal once.`,
    );
  });

  return job;
}
