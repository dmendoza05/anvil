import { IconBriefcase, IconFileText, IconLoader2, IconPlus, IconSettings } from "@tabler/icons-react"

import { cn } from "cn"

import { TabsList, TabsTrigger } from "~/components/ui/tabs"
import type { ChatSummaryView } from "~/routes/api/chat/route"
import { SETTINGS_TAB } from "./use-open-chats"

/** A chat that has no summary yet (just opened): shown by its id until the list loads. */
export type RailChat = Pick<ChatSummaryView, "id" | "applicationId" | "short" | "label" | "title" | "running">

const trigger =
  "h-auto w-full flex-none flex-col justify-center gap-1 rounded-xl px-1 py-2 text-[11px] leading-tight font-normal group-data-vertical/tabs:justify-center group-data-vertical/tabs:px-1 group-data-vertical/tabs:py-2"

/**
 * The strip down the side of the chat panel: Settings first, then a tab per
 * open chat, then "+" for a new chat about the page. A chat Claude is answering
 * in gets the moving streak; one that finished while its tab wasn't shown gets
 * a dot until it's opened.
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
    <div className="flex w-18 shrink-0 flex-col gap-1 overflow-y-auto border-e p-1.5">
      <TabsList variant="line" aria-label="Chat tabs" className="w-full gap-1 p-0 group-data-vertical/tabs:p-0">
        <TabsTrigger value={SETTINGS_TAB} className={trigger} title="Session settings">
          <IconSettings className="size-5" aria-hidden />
          Settings
        </TabsTrigger>
        <div className="my-1 h-px w-full bg-border" aria-hidden />
        {chats.map((chat) => {
          const Icon = chat.applicationId === null ? IconFileText : IconBriefcase
          const isUnread = unread.includes(chat.id)
          return (
            <TabsTrigger
              key={chat.id}
              value={chat.id}
              className={cn(trigger, chat.running && "run-border")}
              title={`${chat.label}: ${chat.title}${chat.running ? " (Claude is answering)" : ""}`}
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
                {chat.running ? ", Claude is answering" : isUnread ? ", new reply" : ""}
              </span>
            </TabsTrigger>
          )
        })}
      </TabsList>
      <button
        type="button"
        onClick={onNewChat}
        disabled={creating}
        aria-label="New chat about this page"
        title="New chat about this page"
        className="flex w-full flex-col items-center gap-1 rounded-xl border border-dashed px-1 py-2 text-[11px] text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
      >
        {creating ? <IconLoader2 className="size-5 animate-spin" aria-hidden /> : <IconPlus className="size-5" aria-hidden />}
        New
      </button>
    </div>
  )
}
