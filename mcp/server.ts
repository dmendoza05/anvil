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

const { SKILL, importResumePrompt, tailorResumePrompt, improveResumePrompt, writeCoverLetterPrompt } = await import(
  "../app/lib/claude-prompts"
);

// ---------- server ----------

// The instructions are read once, when Claude Code starts this server: after
// changing Settings → Estimated numbers, a running session keeps the old rule
// until it restarts. The /mcp__anvil__ prompts below read the setting each time.

const server = new McpServer({ name: "anvil", version: "1.0.0" }, { instructions: anvilInstructions(SKILL) });

// The tools live in app/lib/anvil-tools.server.ts, shared with the API-provider agent.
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

// ---------- permission prompts for chats in the app ----------

// When Anvil's chat panel starts Claude Code, it sets ANVIL_CHAT_ID and passes
// --permission-prompt-tool=mcp__anvil__ask_permission. Claude Code then calls
// this tool whenever it wants to use a tool that isn't allowed up front. The
// request goes into the database, the chat panel shows it, and this waits for
// the user's answer. In a terminal session (no ANVIL_CHAT_ID) the tool doesn't
// exist: Claude Code asks in the terminal as usual.
const chatId = Number(process.env.ANVIL_CHAT_ID);
if (Number.isInteger(chatId) && chatId > 0) {
  const PERMISSION_TIMEOUT_MS = 10 * 60 * 1000;
  const POLL_MS = 400;
  const reply = (decision: object) => ({ content: [{ type: "text" as const, text: JSON.stringify(decision) }] });

  server.registerTool(
    "ask_permission",
    {
      title: "Ask the user",
      description: "Used by Claude Code to ask the user in the Anvil app before running a tool. Never call it yourself.",
      inputSchema: { tool_name: z.string(), input: z.record(z.string(), z.unknown()), tool_use_id: z.string().optional() },
    },
    async ({ tool_name, input }) => {
      const chat = db.getChat(chatId);
      if (!chat) return reply({ behavior: "deny", message: "This chat no longer exists." });
      if (chat.allowedTools.includes(tool_name)) return reply({ behavior: "allow", updatedInput: input });
      // Allowed for every chat in the chat panel's Settings tab.
      const anvilTool = tool_name.replace(/^mcp__anvil__/, "");
      if (tool_name !== anvilTool && (db.getChatSettings().autoAllow as string[]).includes(anvilTool)) {
        return reply({ behavior: "allow", updatedInput: input });
      }

      const id = db.requestPermission(chatId, tool_name, input);
      const deadline = Date.now() + PERMISSION_TIMEOUT_MS;
      while (Date.now() < deadline) {
        const request = db.getPermission(id);
        if (!request || request.decision === "deny") {
          return reply({ behavior: "deny", message: "The user said no. Ask them what they'd like instead." });
        }
        if (request.decision === "allow") return reply({ behavior: "allow", updatedInput: input });
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      }
      db.decidePermission(chatId, id, "deny");
      return reply({ behavior: "deny", message: "The user didn't answer within 10 minutes, so this was skipped." });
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
    description: "Tailor your resume to one of your Anvil applications and save it.",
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
          text: tailorResumePrompt(application, db.getAllowEstimates()),
        },
      },
    ],
  }),
);

// Shows up in Claude Code as /mcp__anvil__write_cover_letter
server.registerPrompt(
  "write_cover_letter",
  {
    title: "Write a cover letter",
    description: "Write a cover letter for one of your Anvil applications, using your wizard answers, and save it.",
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
          text: writeCoverLetterPrompt(application),
        },
      },
    ],
  }),
);

server.registerPrompt(
  "improve_resume",
  {
    title: "Improve my resume",
    description: "Review your resume against the resume-builder skill and rewrite it with you, section by section.",
  },
  () => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: improveResumePrompt(db.getAllowEstimates()),
        },
      },
    ],
  }),
);

await server.connect(new StdioServerTransport());
console.error(`Anvil MCP server ready (database: ${db.getDbPath()})`);
