import { IconBriefcase, IconFileText, IconLoader2, IconPlus, IconSettings } from "@tabler/icons-react"

import { cn } from "cn"

import { TabsList, TabsTrigger } from "~/components/ui/tabs"
import type { ChatSummaryView } from "~/routes/api/chat/route"
import { SETTINGS_TAB } from "./use-open-chats"

/** A chat that has no summary yet (just opened): shown by its id until the list loads. */
export type RailChat = Pick<ChatSummaryView, "id" | "applicationId" | "short" | "label" | "title" | "running">

// The active tab's line goes on its start edge, beside the conversation (the strip is on the panel's right).
const trigger =
  "h-auto w-full flex-none flex-col justify-center gap-1 rounded-xl px-1 py-2 text-[11px] leading-tight font-normal group-data-vertical/tabs:justify-center group-data-vertical/tabs:px-1 group-data-vertical/tabs:py-2 group-data-vertical/tabs:after:end-auto group-data-vertical/tabs:after:-start-1"

/**
 * The strip down the right side of the chat panel: a tab per open chat, then
 * "+" for a new chat about the page, and Settings at the bottom. The chats
 * scroll; Settings stays in view. A chat Claude is answering in gets the
 * moving streak; one that finished while its tab wasn't shown gets a dot until
 * it's opened.
 */
export function ChatTabRail({
  chats,
  unread,
  creating,
  onNewChat,
}: {
  chats: RailChat[]
  unread: number[]
  creating: boolean
  onNewChat: () => void
}) {
  return (
    <div className="flex w-18 shrink-0 flex-col border-s p-1.5">
      <TabsList variant="line" aria-label="Chat tabs" className="min-h-0 w-full flex-1 gap-1 p-0 group-data-vertical/tabs:p-0">
        {/* The chats and "New" scroll; Settings below stays put. */}
        <div className="flex min-h-0 w-full flex-1 flex-col gap-1 overflow-y-auto">
          {chats.map((chat) => {
            const Icon = chat.applicationId === null ? IconFileText : IconBriefcase
            const isUnread = unread.includes(chat.id)
            return (
              <TabsTrigger
                key={chat.id}
                value={chat.id}
                className={cn(trigger, chat.running && "run-border")}
                title={`${chat.label}: ${chat.title}${chat.running ? " (AI is answering)" : ""}`}
              >
                <span className="relative">
                  <Icon className="size-5" aria-hidden />
                  {isUnread && (
                    <span aria-hidden className="absolute -top-1 -end-1.5 size-2.5 rounded-full bg-destructive ring-2 ring-background" />
                  )}
                </span>
                <span className="w-full truncate text-center">{chat.short}</span>
                {/* Tells apart chats about the same thing. */}
                <span className="w-full truncate text-center text-[10px] text-muted-foreground" aria-hidden>
                  {chat.title}
                </span>
                <span className="sr-only">
                  {chat.label}, {chat.title}
                  {chat.running ? ", AI is answering" : isUnread ? ", new reply" : ""}
                </span>
              </TabsTrigger>
            )
          })}
          <button
            type="button"
            onClick={onNewChat}
            disabled={creating}
            aria-label="New chat about this page"
            title="New chat about this page"
            className="flex w-full shrink-0 flex-col items-center gap-1 rounded-xl border border-dashed px-1 py-2 text-[11px] text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
          >
            {creating ? <IconLoader2 className="size-5 animate-spin" aria-hidden /> : <IconPlus className="size-5" aria-hidden />}
            New
          </button>
        </div>
        <div className="my-1 h-px w-full shrink-0 bg-border" aria-hidden />
        <TabsTrigger value={SETTINGS_TAB} className={cn(trigger, "shrink-0")} title="Session settings">
          <IconSettings className="size-5" aria-hidden />
          Settings
        </TabsTrigger>
      </TabsList>
    </div>
  )
}
