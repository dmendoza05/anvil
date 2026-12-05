/**
 * Runs Claude Code (`claude -p`) on this computer, with Anvil's MCP server, the
 * tools the task allows and read access to the resume-builder skill. Anything
 * else is refused without asking (permission mode dontAsk).
 */
import { execFile, spawn } from "node:child_process";
import path from "node:path";

import { getActiveProfileId } from "~/lib/db/profiles.server";
import type { AgentTask, JobReporter } from "./jobs.server";
import { promptFor, stepLabel, TOOLS } from "./jobs.server";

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

function allowedTools(task: AgentTask): string {
  const anvil = TOOLS[task.kind].map((name) => `mcp__anvil__${name}`);
  return [...anvil, "Read(./.claude/skills/**)"].join(",");
}

export function runClaudeCode(task: AgentTask, report: JobReporter): Promise<void> {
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
    // ANVIL_PROFILE keeps the run's MCP server on this profile's data.
    { cwd: root, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, ANVIL_PROFILE: getActiveProfileId() } },
  );
  child.stdin.end(promptFor(task));
  report.signal.addEventListener("abort", () => child.kill());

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
        if (part.type === "tool_use") report.step(stepLabel(String(part.name)));
      }
    } else if (event.type === "result") {
      const text = typeof event.result === "string" ? event.result.trim() : "";
      if (event.is_error || event.subtype !== "success") report.finish("failed", text || "Claude stopped before finishing.");
      else report.finish("done", text || "Done.");
    }
  }

  return new Promise((resolve) => {
    child.on("error", (err) => {
      report.finish("failed", `Couldn't start Claude Code: ${err.message}`);
      resolve();
    });
    child.on("close", (code) => {
      report.finish(
        "failed",
        code === 0
          ? "Claude finished without a summary."
          : `Claude Code exited with an error${stderr.trim() ? `: ${stderr.trim().split("\n").at(-1)}` : "."} If it asks you to log in, run \`claude\` in a terminal once.`,
      );
      resolve();
    });
  });
}
