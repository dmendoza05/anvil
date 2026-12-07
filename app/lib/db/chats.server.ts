/**
 * Chats with Claude Code inside the app: the conversations, their messages, and
 * the permission requests Claude makes while answering. Shared by the web app
 * (which shows them) and the MCP server (which files permission requests and
 * waits for the answer), so relative imports only.
 */
import { randomUUID } from "node:crypto";

import { getDb } from "./client.server";
import { requireString } from "./validate.server";

/** How long a chat's replies are; null follows the chat settings. */
export type ChatReplyLength = "short" | "long";

export function isChatReplyLength(value: unknown): value is ChatReplyLength {
  return value === "short" || value === "long";
}

export type ChatMessageStatus = "running" | "done" | "failed" | "stopped";

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  text: string;
  status: ChatMessageStatus;
  steps: string[];
  createdAt: string;
};

export type Chat = {
  id: number;
  /** The application the chat is about, or null for the resume. */
  applicationId: number | null;
  /** Claude Code's session, resumed for each message. */
  sessionId: string;
  allowedTools: string[];
  replyLength: ChatReplyLength | null;
  createdAt: string;
  updatedAt: string;
};

export type PermissionDecision = "pending" | "allow" | "deny";

export type ChatPermission = {
  id: number;
  chatId: number;
  toolName: string;
  input: unknown;
  decision: PermissionDecision;
  createdAt: string;
};

export const MAX_CHAT_MESSAGE = 20_000;

type ChatRow = {
  id: number;
  application_id: number | null;
  session_id: string;
  allowed_tools: string;
  reply_length: string | null;
  created_at: string;
  updated_at: string;
};

type MessageRow = {
  id: number;
  role: "user" | "assistant";
  text: string;
  status: ChatMessageStatus;
  steps: string;
  created_at: string;
};

type PermissionRow = {
  id: number;
  chat_id: number;
  tool_name: string;
  input: string;
  decision: PermissionDecision;
  created_at: string;
};

function chatFromRow(row: ChatRow): Chat {
  return {
    id: row.id,
    applicationId: row.application_id,
    sessionId: row.session_id,
    allowedTools: JSON.parse(row.allowed_tools) as string[],
    replyLength: isChatReplyLength(row.reply_length) ? row.reply_length : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function messageFromRow(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    role: row.role,
    text: row.text,
    status: row.status,
    steps: JSON.parse(row.steps) as string[],
    createdAt: row.created_at,
  };
}

function permissionFromRow(row: PermissionRow): ChatPermission {
  return {
    id: row.id,
    chatId: row.chat_id,
    toolName: row.tool_name,
    input: JSON.parse(row.input),
    decision: row.decision,
    createdAt: row.created_at,
  };
}

// ---------- chats ----------

export function getChat(id: number): Chat | null {
  const row = getDb().prepare("SELECT * FROM chats WHERE id = ?").get(id) as ChatRow | undefined;
  return row ? chatFromRow(row) : null;
}

/** The most recent chat about an application (or the resume, with null). */
export function getLatestChat(applicationId: number | null): Chat | null {
  const row = getDb()
    .prepare("SELECT * FROM chats WHERE application_id IS ? ORDER BY updated_at DESC, id DESC LIMIT 1")
    .get(applicationId) as ChatRow | undefined;
  return row ? chatFromRow(row) : null;
}

export function createChat(applicationId: number | null): Chat {
  const row = getDb()
    .prepare("INSERT INTO chats (application_id, session_id) VALUES (?, ?) RETURNING *")
    .get(applicationId, randomUUID()) as ChatRow;
  return chatFromRow(row);
}

export function touchChat(id: number) {
  getDb().prepare("UPDATE chats SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(id);
}

/** A chat as the chat panel's tabs and recent list show it. */
export type ChatSummary = {
  id: number;
  applicationId: number | null;
  /** The user's first message, or null before there is one. */
  firstMessage: string | null;
  messageCount: number;
  /** When the last message was written, or null with none. */
  lastMessageAt: string | null;
  updatedAt: string;
};

type SummaryRow = {
  id: number;
  application_id: number | null;
  first_message: string | null;
  message_count: number;
  last_message_at: string | null;
  updated_at: string;
};

const SUMMARY_SELECT = `
  SELECT c.id, c.application_id, c.updated_at,
    (SELECT substr(text, 1, 200) FROM chat_messages WHERE chat_id = c.id AND role = 'user' ORDER BY id LIMIT 1) AS first_message,
    (SELECT count(*) FROM chat_messages WHERE chat_id = c.id) AS message_count,
    (SELECT max(created_at) FROM chat_messages WHERE chat_id = c.id) AS last_message_at
  FROM chats c`;

function summaryFromRow(row: SummaryRow): ChatSummary {
  return {
    id: row.id,
    applicationId: row.application_id,
    firstMessage: row.first_message,
    messageCount: row.message_count,
    lastMessageAt: row.last_message_at,
    updatedAt: row.updated_at,
  };
}

/** The chats with messages, most recently used first. */
export function listRecentChats(limit = 20): ChatSummary[] {
  const rows = getDb()
    .prepare(
      `${SUMMARY_SELECT} WHERE EXISTS (SELECT 1 FROM chat_messages WHERE chat_id = c.id)
       ORDER BY c.updated_at DESC, c.id DESC LIMIT ?`,
    )
    .all(limit) as SummaryRow[];
  return rows.map(summaryFromRow);
}

/** The given chats, in the order given; ids with no chat are left out. */
export function getChatSummaries(ids: number[]): ChatSummary[] {
  if (ids.length === 0) return [];
  const rows = getDb()
    .prepare(`${SUMMARY_SELECT} WHERE c.id IN (${ids.map(() => "?").join(",")})`)
    .all(...ids) as SummaryRow[];
  const byId = new Map(rows.map((row) => [row.id, summaryFromRow(row)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Sets how long this chat's replies are; null goes back to the chat settings. */
export function setChatReplyLength(id: number, length: ChatReplyLength | null) {
  getDb().prepare("UPDATE chats SET reply_length = ? WHERE id = ?").run(length, id);
}

/**
 * Empties a chat: its messages and permission requests go, and its next
 * message starts a new Claude Code session, so Claude starts fresh too. What
 * it may do without asking and its reply length stay.
 */
export function clearChat(id: number) {
  const db = getDb();
  db.prepare("DELETE FROM chat_permissions WHERE chat_id = ?").run(id);
  db.prepare("DELETE FROM chat_messages WHERE chat_id = ?").run(id);
  db.prepare(
    "UPDATE chats SET session_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
  ).run(randomUUID(), id);
}

/** Lets a tool run without asking again for the rest of this chat. */
export function allowToolForChat(id: number, toolName: string) {
  getDb()
    .prepare(
      `UPDATE chats SET allowed_tools = json_insert(allowed_tools, '$[#]', ?)
       WHERE id = ? AND NOT EXISTS (SELECT 1 FROM json_each(allowed_tools) WHERE value = ?)`,
    )
    .run(toolName, id, toolName);
}

// ---------- messages ----------

export function listChatMessages(chatId: number): ChatMessage[] {
  const rows = getDb()
    .prepare("SELECT * FROM chat_messages WHERE chat_id = ? ORDER BY id")
    .all(chatId) as MessageRow[];
  return rows.map(messageFromRow);
}

export function addChatMessage(
  chatId: number,
  input: { role: "user" | "assistant"; text: string; status?: ChatMessageStatus },
): ChatMessage {
  const text = input.role === "user" ? requireString(input.text, "Message", MAX_CHAT_MESSAGE) : input.text;
  const row = getDb()
    .prepare("INSERT INTO chat_messages (chat_id, role, text, status) VALUES (?, ?, ?, ?) RETURNING *")
    .get(chatId, input.role, text, input.status ?? "done") as MessageRow;
  touchChat(chatId);
  return messageFromRow(row);
}

export function updateChatMessage(
  id: number,
  changes: { text?: string; status?: ChatMessageStatus; steps?: string[] },
) {
  const current = getDb().prepare("SELECT * FROM chat_messages WHERE id = ?").get(id) as MessageRow | undefined;
  if (!current) return;
  getDb()
    .prepare("UPDATE chat_messages SET text = ?, status = ?, steps = ? WHERE id = ?")
    .run(
      changes.text ?? current.text,
      changes.status ?? current.status,
      changes.steps ? JSON.stringify(changes.steps) : current.steps,
      id,
    );
}

/** Answers that were still running when their Claude process went away (say, Anvil restarted). */
export function failOrphanedChatMessages(chatId: number, isLive: boolean) {
  if (isLive) return;
  getDb()
    .prepare(
      `UPDATE chat_messages SET status = 'failed',
         text = CASE WHEN text = '' THEN 'Claude stopped: Anvil restarted while it was answering.' ELSE text END
       WHERE chat_id = ? AND status = 'running'`,
    )
    .run(chatId);
  denyPendingPermissions(chatId);
}

// ---------- permission requests ----------

export function requestPermission(chatId: number, toolName: string, input: unknown): number {
  const row = getDb()
    .prepare("INSERT INTO chat_permissions (chat_id, tool_name, input) VALUES (?, ?, ?) RETURNING id")
    .get(chatId, toolName, JSON.stringify(input ?? {})) as { id: number };
  return row.id;
}

export function getPermission(id: number): ChatPermission | null {
  const row = getDb().prepare("SELECT * FROM chat_permissions WHERE id = ?").get(id) as PermissionRow | undefined;
  return row ? permissionFromRow(row) : null;
}

export function listPendingPermissions(chatId: number): ChatPermission[] {
  const rows = getDb()
    .prepare("SELECT * FROM chat_permissions WHERE chat_id = ? AND decision = 'pending' ORDER BY id")
    .all(chatId) as PermissionRow[];
  return rows.map(permissionFromRow);
}

/** Records the user's answer. Returns false if the request was already answered or isn't in this chat. */
export function decidePermission(chatId: number, id: number, decision: "allow" | "deny"): boolean {
  const result = getDb()
    .prepare(
      `UPDATE chat_permissions SET decision = ?, decided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? AND chat_id = ? AND decision = 'pending'`,
    )
    .run(decision, id, chatId);
  return result.changes > 0;
}

export function denyPendingPermissions(chatId: number) {
  getDb()
    .prepare(
      `UPDATE chat_permissions SET decision = 'deny', decided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE chat_id = ? AND decision = 'pending'`,
    )
    .run(chatId);
}
