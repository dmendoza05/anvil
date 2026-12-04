import { data } from "react-router";
import type { Route } from "./+types/api.chat";

import { getAvailableAgents, isLocalUser, isSameOrigin, stepLabel } from "~/lib/agents/jobs.server";
import { getLiveTurn, isChatRunning, sendChatMessage, stopChat } from "~/lib/agents/claude-chat.server";
import {
  allowToolForChat,
  createChat,
  decidePermission,
  failOrphanedChatMessages,
  getApplication,
  getChat,
  getLatestChat,
  getPermission,
  listChatMessages,
  listPendingPermissions,
  MAX_CHAT_MESSAGE,
  type Chat,
  type ChatPermission,
} from "~/lib/db/index.server";

/**
 * The chat panel's endpoint: Claude Code only, and only for the local user.
 *
 * GET  /api/chat?applicationId=<id>   the latest chat about that application
 *      (no applicationId: about the master resume), with Claude's answer so far
 *      and any permission requests waiting for the user.
 * POST /api/chat  intent=send | new | stop | permission
 */

async function requireClaude(request: Request) {
  if (!isLocalUser(request)) throw data("Not found", { status: 404 });
  if (!(await getAvailableAgents(request)).claude) throw data("Claude Code isn't installed or is turned off", { status: 400 });
}

function parseApplicationId(value: FormDataEntryValue | string | null): number | null {
  if (value === null || value === "") return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw data("Bad application id", { status: 400 });
  if (!getApplication(id)) throw data("No such application", { status: 404 });
  return id;
}

function requireChat(value: FormDataEntryValue | null): Chat {
  const chat = getChat(Number(value));
  if (!chat) throw data("No such chat", { status: 404 });
  return chat;
}

/** What the panel shows for a permission request: a sentence, plus the raw input for the curious. */
function describePermission(request: ChatPermission) {
  const input = (request.input ?? {}) as Record<string, any>;
  const tool = request.toolName.replace(/^mcp__anvil__/, "");
  const appName = (id: unknown) => {
    const app = typeof id === "number" ? getApplication(id) : null;
    return app ? `${app.role} at ${app.company}` : `application ${String(id)}`;
  };
  let title: string;
  switch (tool) {
    case "update_profile":
      title = "Replace your master resume with an updated version";
      break;
    case "save_tailored_resume":
      title = `Save a tailored resume for ${appName(input.id)}`;
      break;
    case "create_application":
      title = `Add an application: ${input.role ?? "a role"} at ${input.company ?? "a company"}`;
      break;
    case "update_application": {
      const fields = Object.keys(input).filter((k) => k !== "id");
      title = `Change ${fields.length ? fields.join(", ") : "details"} of ${appName(input.id)}`;
      break;
    }
    case "finish_resume_import":
      title = "Clear the uploaded resume text (it's already in your profile)";
      break;
    case "Read":
      title = `Read the file ${String(input.file_path ?? "")}`;
      break;
    default:
      title = `Use ${stepLabel(request.toolName).toLowerCase()}`;
  }
  const details = JSON.stringify(input, null, 2);
  return {
    id: request.id,
    tool: request.toolName,
    title,
    details: details.length > 6000 ? `${details.slice(0, 6000)}\n…` : details,
  };
}

export type ChatPermissionView = ReturnType<typeof describePermission>;

function view(chat: Chat | null, error: string | null = null) {
  if (!chat) return { chat: null, messages: [], running: false, permissions: [] as ChatPermissionView[], error };
  const running = isChatRunning(chat.id);
  failOrphanedChatMessages(chat.id, running);
  const liveTurn = getLiveTurn(chat.id);
  const messages = listChatMessages(chat.id).map((m) =>
    liveTurn && m.id === liveTurn.messageId ? { ...m, text: liveTurn.text, steps: liveTurn.steps } : m,
  );
  return {
    chat: { id: chat.id, applicationId: chat.applicationId, allowedTools: chat.allowedTools },
    messages: messages.map(({ id, role, text, status, steps }) => ({ id, role, text, status, steps })),
    running,
    permissions: running ? listPendingPermissions(chat.id).map(describePermission) : [],
    /** Why the last request didn't go through, to show in the panel. */
    error,
  };
}

export type ChatView = ReturnType<typeof view>;

export async function loader({ request }: Route.LoaderArgs) {
  await requireClaude(request);
  const params = new URL(request.url).searchParams;
  const chatId = params.get("chat");
  if (chatId) return view(requireChat(chatId));
  return view(getLatestChat(parseApplicationId(params.get("applicationId"))));
}

export async function action({ request }: Route.ActionArgs) {
  await requireClaude(request);
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });
  const form = await request.formData();

  switch (form.get("intent")) {
    case "new":
      return view(createChat(parseApplicationId(form.get("applicationId"))));

    case "send": {
      const message = String(form.get("message") ?? "").trim();
      let chat = form.get("chatId") ? requireChat(form.get("chatId")) : null;
      if (!message) return view(chat, "Write a message first.");
      if (message.length > MAX_CHAT_MESSAGE) {
        return view(chat, `That message is too long: keep it under ${MAX_CHAT_MESSAGE.toLocaleString("en-US")} characters.`);
      }
      chat ??= createChat(parseApplicationId(form.get("applicationId")));
      if (isChatRunning(chat.id)) return view(chat, "Claude is still answering. Wait for it, or stop it.");
      const firstMessage = listChatMessages(chat.id).length === 0;
      sendChatMessage(chat, message, { firstMessage });
      return view(chat);
    }

    case "stop": {
      const chat = requireChat(form.get("chatId"));
      stopChat(chat.id);
      return view(chat);
    }

    case "permission": {
      const chat = requireChat(form.get("chatId"));
      const decision = String(form.get("decision"));
      if (decision !== "allow" && decision !== "always" && decision !== "deny") {
        throw data("Bad decision", { status: 400 });
      }
      const permission = getPermission(Number(form.get("permissionId")));
      if (!permission || permission.chatId !== chat.id) throw data("No such request", { status: 404 });
      if (decision === "always") allowToolForChat(chat.id, permission.toolName);
      decidePermission(chat.id, permission.id, decision === "deny" ? "deny" : "allow");
      return view(chat);
    }

    default:
      throw data("Unknown intent", { status: 400 });
  }
}
