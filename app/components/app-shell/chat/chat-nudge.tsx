import { useEffect, useState } from "react"
import { IconBulb, IconPlus, IconX } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { CACHE_IDLE_MS, IDLE_HINT_MESSAGES, LONG_CHAT_MESSAGES } from "~/lib/chat-settings"
import { useDismissedHints } from "./use-open-chats"

type Hint = { key: string; text: string }

/**
 * Which hint a chat shows, if any. A long chat comes first; after it, coming
 * back from a break, once the cached start of the chat has expired.
 */
function hintFor(chatId: number, messageCount: number, lastMessageAt: string | null, now: number): Hint | null {
  if (messageCount >= LONG_CHAT_MESSAGES) {
    return {
      key: `long:${chatId}`,
      text: "This chat is getting long, and each message sends all of it again. For a new topic, a new chat uses less.",
    }
  }
  const last = lastMessageAt ? Date.parse(lastMessageAt) : NaN
  if (messageCount >= IDLE_HINT_MESSAGES && now - last > CACHE_IDLE_MS) {
    return {
      // One per break: a later break can show it again.
      key: `idle:${chatId}:${lastMessageAt}`,
      text: "Picking up after a break reads the whole chat again. If this is a new topic, a new chat costs less.",
    }
  }
  return null
}

/**
 * A gentle hint above the message box to save tokens: start a new chat when
 * this one is long, or when coming back to a long one after a break. It never
 * blocks anything, and once closed it stays closed for that chat.
 */
export function ChatNudge({
  chatId,
  messageCount,
  lastMessageAt,
  hidden,
  onNewChat,
}: {
  chatId: number
  messageCount: number
  lastMessageAt: string | null
  /** While Claude answers there's nothing to decide. */
  hidden: boolean
  onNewChat: () => void
}) {
  const { isDismissed, dismiss } = useDismissedHints()
  // Checked again every half minute, so the break hint shows without a reload.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  const hint = hintFor(chatId, messageCount, lastMessageAt, now)
  if (hidden || !hint || isDismissed(hint.key)) return null

  return (
    <div className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/5 p-2 text-xs" role="note">
      <IconBulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1 text-muted-foreground">{hint.text}</p>
      <Button type="button" variant="outline" size="xs" onClick={onNewChat}>
        <IconPlus />
        New chat
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Hide this tip"
        title="Hide this tip"
        onClick={() => dismiss(hint.key)}
      >
        <IconX />
      </Button>
    </div>
  )
}
