import {
  IconArrowsExchange,
  IconCopy,
  IconDots,
  IconEraser,
  IconExternalLink,
  IconLoader2,
  IconMessage2,
  IconPictureInPicture,
  IconPlus,
  IconX,
} from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import type { ChatSummaryView } from "~/routes/api/chat/route"

export type ReplyLengthChoice = "default" | "short" | "long"

const LENGTH_LABEL: Record<ReplyLengthChoice, string> = { default: "As in settings", short: "Short", long: "Long" }

/** The "Switch chat" submenu: the recent chats, to show another one here, and a new chat. */
export type ChatSwitcher = {
  /** The recent chats, newest first; undefined while they load. */
  chats: ChatSummaryView[] | undefined
  /** The chat shown now, if it has started. */
  currentId: number | null
  onSwitch: (chatId: number) => void
  onNewChat: () => void
}

/**
 * The menu of what can be done with one chat: in the panel's toolbar (the "…" button), and in the
 * floating chat's header (a settings button, since dragging the header moves the window).
 * Clearing asks once more, in a submenu, since the messages can't come back. "Open as floating
 * chat" moves it to a small window over the page; when it already has one, the item goes to that
 * window instead. Items whose handler isn't given are left out.
 */
export function ChatActionsMenu({
  trigger = { icon: <IconDots />, label: "Chat actions", size: "icon-xs" },
  replyLength,
  defaultShort,
  running,
  hasMessages,
  onReplyLength,
  switcher,
  floating = false,
  onFloat,
  onOpenInPanel,
  onCopy,
  onClear,
  onClose,
  onOpenChange,
}: {
  /** The button that opens the menu: its icon, its accessible name and its size. */
  trigger?: { icon: React.ReactNode; label: string; size: "icon-xs" | "icon-sm" }
  replyLength: ReplyLengthChoice
  /** Whether "As in settings" means short answers (Settings → Short answers). */
  defaultShort: boolean
  running: boolean
  hasMessages: boolean
  /** Sets the reply length; without it (no chat yet) the item is disabled. */
  onReplyLength?: (length: ReplyLengthChoice) => void
  switcher?: ChatSwitcher
  /** Whether this chat is already open in a floating window. */
  floating?: boolean
  /** Opens the chat in a floating window, or goes to the one it has. */
  onFloat?: () => void
  /** Carries the chat over to the side panel. */
  onOpenInPanel?: () => void
  onCopy: () => void
  onClear: () => void
  /** Closes the tab; the chat stays. */
  onClose?: () => void
  /** The menu opened or closed: the floating chat loads its recent chats on opening. */
  onOpenChange?: (open: boolean) => void
}) {
  return (
    <DropdownMenu onOpenChange={(open) => onOpenChange?.(open)}>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size={trigger.size} aria-label={trigger.label} title={trigger.label} />}
      >
        {trigger.icon}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={onClose ? "end" : "start"} className="w-60">
        {switcher && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <IconArrowsExchange />
                  Switch chat
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-72">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Recent chats</DropdownMenuLabel>
                    {switcher.chats === undefined ? (
                      <DropdownMenuItem disabled>
                        <IconLoader2 className="animate-spin" />
                        Loading…
                      </DropdownMenuItem>
                    ) : switcher.chats.length === 0 ? (
                      <DropdownMenuItem disabled>No other chats yet</DropdownMenuItem>
                    ) : (
                      <DropdownMenuRadioGroup
                        value={switcher.currentId ?? undefined}
                        onValueChange={(value) => switcher.onSwitch(value as number)}
                      >
                        {switcher.chats.map((chat) => (
                          <DropdownMenuRadioItem key={chat.id} value={chat.id} closeOnClick>
                            <span className="flex min-w-0 flex-col">
                              <span className="truncate">{chat.title}</span>
                              <span className="truncate text-xs text-muted-foreground">
                                {chat.label}
                                {chat.running ? " · answering" : ""}
                              </span>
                            </span>
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    )}
                  </DropdownMenuGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem onClick={switcher.onNewChat} disabled={running || !hasMessages}>
                <IconPlus />
                New chat
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={!onReplyLength}>
              <IconMessage2 />
              Responses: {LENGTH_LABEL[replyLength]}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Replies in this chat, from the next message</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={replyLength}
                  onValueChange={(value) => onReplyLength?.(value as ReplyLengthChoice)}
                >
                  <DropdownMenuRadioItem value="default" closeOnClick>
                    As in settings ({defaultShort ? "short" : "normal"})
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="short" closeOnClick>Short: a few sentences</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="long" closeOnClick>Long: full explanations</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          {onFloat && (
            <DropdownMenuItem onClick={onFloat}>
              <IconPictureInPicture />
              {floating ? "Go to floating chat" : "Open as floating chat"}
            </DropdownMenuItem>
          )}
          {onOpenInPanel && (
            <DropdownMenuItem onClick={onOpenInPanel}>
              <IconExternalLink />
              Open in the chat panel
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onCopy} disabled={!hasMessages}>
            <IconCopy />
            Copy chat as text
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={running || !hasMessages}>
              <IconEraser />
              Clear chat
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-64">
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  Deletes every message here. Claude starts this chat over with nothing from before.
                </DropdownMenuLabel>
                <DropdownMenuItem variant="destructive" onClick={onClear}>
                  <IconEraser />
                  Clear all messages
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        {onClose && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onClose}>
              <IconX />
              Close tab
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
