/**
 * Anvil MCP server: lets Claude Code read and update your Anvil data.
 *
 * Claude Code starts this automatically (see .mcp.json) and talks to it over
 * stdin/stdout, so it is only reachable from your own machine. It works on the
 * same SQLite database as the web app, through the same validation, and it
 * deliberately has no delete tool: deleting stays a decision you make in the app.
 *
 * Never write to stdout here (no console.log): stdout carries the MCP protocol.
 * Use console.error for diagnostics.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// Use the project's data/ folder no matter which directory we were started from.
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.DATA_DIR ??= path.join(projectRoot, "data");

const { ANVIL_TOOLS, anvilInstructions, callAnvilTool } = await import("../app/lib/anvil-tools.server");
const db = await import("../app/lib/db/index.server");

const { SKILL, importResumePrompt, tailorResumePrompt, improveResumePrompt } = await import("../app/lib/claude-prompts");

// ---------- server ----------

const server = new McpServer({ name: "anvil", version: "1.0.0" }, { instructions: anvilInstructions(SKILL) });

// The tools live in app/lib/anvil-tools.server.ts, shared with the OpenRouter agent.
for (const [name, def] of Object.entries(ANVIL_TOOLS) as [keyof typeof ANVIL_TOOLS, (typeof ANVIL_TOOLS)[keyof typeof ANVIL_TOOLS]][]) {
  server.registerTool(
    name,
    {
      title: def.title,
      description: def.description,
      ...("input" in def && def.input && { inputSchema: def.input }),
      ...("annotations" in def && def.annotations && { annotations: def.annotations }),
    },
    (input: unknown) => {
      const { text, error } = callAnvilTool(name, input);
      return { content: [{ type: "text" as const, text }], ...(error && { isError: true }) };
    },
  );
}

server.registerPrompt(
  "import_resume",
  {
    title: "Import my resume",
    description: "Turn the resume you uploaded in Anvil into your profile.",
  },
  () => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: importResumePrompt(),
        },
      },
    ],
  }),
);

// A ready-made prompt: shows up in Claude Code as /mcp__anvil__tailor_resume
server.registerPrompt(
  "tailor_resume",
  {
    title: "Tailor my resume",
    description: "Tailor your master resume to one of your Anvil applications and save it.",
    argsSchema: {
      application: z.string().describe('Application id, or the company name, e.g. "3" or "Acme"'),
    },
  },
  ({ application }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: tailorResumePrompt(application),
        },
      },
    ],
  }),
);

server.registerPrompt(
  "improve_resume",
  {
    title: "Improve my resume",
    description: "Review your master resume against the resume-builder skill and rewrite it with you, section by section.",
  },
  () => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: improveResumePrompt(),
        },
      },
    ],
  }),
);

await server.connect(new StdioServerTransport());
console.error(`Anvil MCP server ready (database: ${db.getDbPath()})`);
