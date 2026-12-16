import { data } from "react-router";
import type { Route } from "./+types/route";

import { getAvailableAgents, isLocalUser, isSameOrigin, stepLabel } from "~/lib/agents/jobs.server";
import {
  getLiveTurn,
  isChatRunning,
  sendChatMessage,
  stopChat,
  type ChatAttachment,
} from "~/lib/agents/claude-chat.server";
import { MAX_CHAT_FILES } from "~/lib/import/limits";
import { extractTextFromFile } from "~/lib/import/extract.server";
import { ValidationError } from "~/lib/db/validate.server";
import {
  allowToolForChat,
  clearChat,
  createChat,
  decidePermission,
  failOrphanedChatMessages,
  getApplication,
  getChat,
  getChatSettings,
  getChatSummaries,
  getLatestChat,
  getPermission,
  listChatMessages,
  listPendingPermissions,
  listRecentChats,
  MAX_CHAT_MESSAGE,
  setChatReplyLength,
  setChatSettings,
  isChatReplyLength,
  type Chat,
  type ChatPermission,
  type ChatSummary,
} from "~/lib/db/index.server";
import { isChatModel, isChatWriteTool, type ChatSettings } from "~/lib/chat-settings";

/**
 * The chat panel's endpoint: Claude Code only, and only for the local user.
 *
 * GET  /api/chat?applicationId=<id>   the latest chat about that application
 *      (no applicationId: about the resume), with Claude's answer so far
 *      and any permission requests waiting for the user.
 * GET  /api/chat?chats=1&ids=1,2   the panel's tabs: those chats, the recent
 *      ones, and the chat settings.
 * POST /api/chat  intent=send | new | stop | permission | settings | clear | reply-length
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
      title = "Replace your resume with an updated version";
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

/** `gone`: the chat asked for no longer exists (say, its application was deleted). */
function view(chat: Chat | null, error: string | null = null, gone = false) {
  if (!chat) return { chat: null, messages: [], running: false, permissions: [] as ChatPermissionView[], error, gone };
  const running = isChatRunning(chat.id);
  failOrphanedChatMessages(chat.id, running);
  const liveTurn = getLiveTurn(chat.id);
  const messages = listChatMessages(chat.id).map((m) =>
    liveTurn && m.id === liveTurn.messageId ? { ...m, text: liveTurn.text, steps: liveTurn.steps } : m,
  );
  return {
    chat: { id: chat.id, applicationId: chat.applicationId, allowedTools: chat.allowedTools, replyLength: chat.replyLength },
    messages: messages.map(({ id, role, text, status, steps, createdAt }) => ({ id, role, text, status, steps, createdAt })),
    running,
    permissions: running ? listPendingPermissions(chat.id).map(describePermission) : [],
    /** Why the last request didn't go through, to show in the panel. */
    error,
    gone,
  };
}

export type ChatView = ReturnType<typeof view>;

/** A chat as a tab or a line in the recent list shows it. */
function summaryView(chat: ChatSummary) {
  const app = chat.applicationId === null ? null : getApplication(chat.applicationId);
  const title = chat.firstMessage?.replace(/\s+/g, " ").trim() ?? "";
  return {
    id: chat.id,
    applicationId: chat.applicationId,
    label: chat.applicationId === null ? "Your resume" : app ? `${app.role} at ${app.company}` : "Deleted application",
    /** Short name for the tab rail. */
    short: chat.applicationId === null ? "Resume" : (app?.company ?? "Deleted"),
    title: title ? (title.length > 80 ? `${title.slice(0, 80)}…` : title) : "New chat",
    messageCount: chat.messageCount,
    lastMessageAt: chat.lastMessageAt,
    running: isChatRunning(chat.id),
  };
}

export type ChatSummaryView = ReturnType<typeof summaryView>;

function tabsView(ids: number[]) {
  return {
    settings: getChatSettings(),
    open: getChatSummaries(ids).map(summaryView),
    recent: listRecentChats(20).map(summaryView),
  };
}

export type ChatTabsView = ReturnType<typeof tabsView>;

function parseIds(value: string | null): number[] {
  return (value ?? "")
    .split(",")
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, 50);
}

function parseSettings(form: FormData): Partial<ChatSettings> {
  const next: Partial<ChatSettings> = {};
  const model = form.get("model");
  if (model !== null) {
    if (!isChatModel(model)) throw data("Bad model", { status: 400 });
    next.model = model;
  }
  const flag = (name: string) => {
    const value = form.get(name);
    return value === null ? undefined : value === "1";
  };
  next.shortAnswers = flag("shortAnswers");
  next.minimalActions = flag("minimalActions");
  if (form.has("autoAllow")) next.autoAllow = form.getAll("autoAllow").filter(isChatWriteTool);
  return next;
}

export async function loader({ request }: Route.LoaderArgs) {
  await requireClaude(request);
  const params = new URL(request.url).searchParams;
  if (params.get("chats")) return tabsView(parseIds(params.get("ids")));
  const chatId = params.get("chat");
  if (chatId) {
    // A tab or window the browser kept may name a deleted chat: say so instead of failing the page.
    const chat = getChat(Number(chatId));
    return chat ? view(chat) : view(null, null, true);
  }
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
      const files = form.getAll("file").filter((f): f is File => f instanceof File && f.name !== "");
      if (!message && files.length === 0) return view(chat, "Write a message first.");
      if (message.length > MAX_CHAT_MESSAGE) {
        return view(chat, `That message is too long: keep it under ${MAX_CHAT_MESSAGE.toLocaleString("en-US")} characters.`);
      }
      if (files.length > MAX_CHAT_FILES) return view(chat, `A message can carry at most ${MAX_CHAT_FILES} files.`);
      if (chat && isChatRunning(chat.id)) return view(chat, "Claude is still answering. Wait for it, or stop it.");
      // Read the files before starting a chat, so a file that can't be read doesn't leave an empty one.
      const attachments: ChatAttachment[] = [];
      for (const file of files) {
        try {
          attachments.push({ name: file.name, text: await extractTextFromFile(file) });
        } catch (error) {
          if (error instanceof ValidationError) return view(chat, `${file.name}: ${error.message}`);
          throw error;
        }
      }
      chat ??= createChat(parseApplicationId(form.get("applicationId")));
      if (isChatRunning(chat.id)) return view(chat, "Claude is still answering. Wait for it, or stop it.");
      const firstMessage = listChatMessages(chat.id).length === 0;
      sendChatMessage(chat, message, { firstMessage, attachments });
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

    case "clear": {
      const chat = requireChat(form.get("chatId"));
      if (isChatRunning(chat.id)) return view(chat, "Claude is still answering. Stop it before clearing the chat.");
      clearChat(chat.id);
      return view(getChat(chat.id));
    }

    case "reply-length": {
      const chat = requireChat(form.get("chatId"));
      const length = String(form.get("length") ?? "");
      if (length !== "default" && !isChatReplyLength(length)) throw data("Bad reply length", { status: 400 });
      setChatReplyLength(chat.id, length === "default" ? null : length);
      return view(getChat(chat.id));
    }

    case "settings":
      setChatSettings(parseSettings(form));
      return tabsView(parseIds(String(form.get("ids") ?? "")));

    default:
      throw data("Unknown intent", { status: 400 });
  }
}
