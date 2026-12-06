/**
 * One question to an AI agent, answered as JSON in a given shape, with no
 * tools: Claude Code on this computer (no MCP servers, away from the Anvil
 * folder) or an API provider. For small jobs whose input may be untrusted
 * or whose answer the user reviews before anything is saved.
 *
 * Throws a ValidationError worded for the user when the agent can't answer.
 */
import { spawn } from "node:child_process";
import os from "node:os";
import { z } from "zod";

import { ValidationError } from "~/lib/db/index.server";
import type { AgentChoice } from "./jobs.server";
import { askProvider } from "./providers.server";

export type Messages = { system: string; user: string };

export async function askJson<S extends z.ZodObject>(
  agent: AgentChoice,
  messages: Messages,
  schema: S,
  { timeoutMs = 3 * 60 * 1000 }: { timeoutMs?: number } = {},
): Promise<z.infer<S>> {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    if (agent.kind === "claude") return parse(schema, await askClaudeCode(messages, schema, signal));
    return parse(schema, await askProvider(agent.provider, agent.model, messages, signal));
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    throw new ValidationError(error instanceof Error ? error.message : String(error));
  }
}

/** The model's JSON, from a reply that may wrap it in prose or a code fence. */
function parse<S extends z.ZodObject>(schema: S, reply: unknown): z.infer<S> {
  try {
    const value =
      typeof reply === "string" ? JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1)) : reply;
    return schema.parse(value);
  } catch {
    throw new ValidationError("The AI's answer couldn't be read. Try again, or pick another model.");
  }
}

/** Claude Code with no tools, answering in the schema. Resolves with its structured output. */
function askClaudeCode(messages: Messages, schema: z.ZodObject, signal: AbortSignal): Promise<unknown> {
  // Without "$schema": Claude Code's validator doesn't know zod's draft 2020-12 URL.
  const { $schema: _drop, ...jsonSchema } = z.toJSONSchema(schema);
  const child = spawn(
    "claude",
    [
      "-p",
      "--output-format=json",
      "--no-session-persistence",
      "--strict-mcp-config",
      "--tools=",
      `--system-prompt=${messages.system}`,
      `--json-schema=${JSON.stringify(jsonSchema)}`,
    ],
    // Away from the Anvil folder, so its CLAUDE.md and project settings stay out of this.
    { cwd: os.tmpdir(), stdio: ["pipe", "pipe", "pipe"], signal },
  );
  child.stdin.end(messages.user);

  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr = (stderr + chunk).slice(-2000)));

  return new Promise((resolve, reject) => {
    child.on("error", (error) => {
      reject(
        new Error(
          signal.aborted ? "Claude took too long to answer. Try again." : `Couldn't start Claude Code: ${error.message}`,
        ),
      );
    });
    child.on("close", () => {
      let result: { is_error?: boolean; result?: unknown; structured_output?: unknown } | null = null;
      try {
        result = JSON.parse(stdout);
      } catch {
        // Handled below.
      }
      if (!result || result.is_error) {
        const why = typeof result?.result === "string" ? result.result : stderr.trim().split("\n").at(-1);
        return reject(
          new Error(
            `Claude Code couldn't answer${why ? `: ${why}` : "."} If it asks you to log in, run \`claude\` in a terminal once.`,
          ),
        );
      }
      resolve(result.structured_output ?? result.result);
    });
  });
}
