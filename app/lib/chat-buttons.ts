/**
 * Where the "Chat with Claude" buttons show (Settings → General): both the
 * header button and the round one in the bottom-right corner, or only one.
 * With only the corner one, it's always there, since it's the way in.
 */
export const CHAT_BUTTONS = ["both", "header", "corner"] as const

export type ChatButtons = (typeof CHAT_BUTTONS)[number]

export const DEFAULT_CHAT_BUTTONS: ChatButtons = "both"

export function isChatButtons(value: unknown): value is ChatButtons {
  return CHAT_BUTTONS.includes(value as ChatButtons)
}

/**
 * When the corner button shows (Settings → General), with the chat panel
 * closed: always, while there's a conversation to get back to, or only while
 * Claude answers and until its new reply is read.
 */
export const CHAT_BUBBLE = ["always", "chat", "activity"] as const

export type ChatBubble = (typeof CHAT_BUBBLE)[number]

export function isChatBubble(value: unknown): value is ChatBubble {
  return CHAT_BUBBLE.includes(value as ChatBubble)
}

/**
 * The corner button's rule in effect. When it's the only chat button it's the
 * way in, so it always shows, whatever was picked. Next to the header button
 * it follows the choice, unset meaning while there's a conversation.
 */
export function chatBubbleRule(bubble: ChatBubble | null, buttons: ChatButtons): ChatBubble {
  if (buttons === "corner") return "always"
  return bubble ?? "chat"
}
