import {
  IconCopy,
  IconDots,
  IconEraser,
  IconMessage2,
  IconPictureInPicture,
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

export type ReplyLengthChoice = "default" | "short" | "long"

const LENGTH_LABEL: Record<ReplyLengthChoice, string> = { default: "As in settings", short: "Short", long: "Long" }

/**
 * The "…" menu in a chat's toolbar: what can be done with this one chat. Clearing asks once
 * more, in a submenu, since the messages can't come back. "Open as floating chat" moves it to a
 * small window over the page; when it already has one, the item goes to that window instead.
 */
export function ChatActionsMenu({
  replyLength,
  defaultShort,
  running,
  hasMessages,
  onReplyLength,
  floating,
  onFloat,
  onCopy,
  onClear,
  onClose,
}: {
  replyLength: ReplyLengthChoice
  /** Whether "As in settings" means short answers (Settings → Short answers). */
  defaultShort: boolean
  running: boolean
  hasMessages: boolean
  onReplyLength: (length: ReplyLengthChoice) => void
  /** Whether this chat is already open in a floating window. */
  floating: boolean
  /** Opens the chat in a floating window, or goes to the one it has. */
  onFloat: () => void
  onCopy: () => void
  onClear: () => void
  onClose: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-xs" aria-label="Chat actions" title="Chat actions" />}
      >
        <IconDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <IconMessage2 />
              Responses: {LENGTH_LABEL[replyLength]}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Replies in this chat, from the next message</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={replyLength}
                  onValueChange={(value) => onReplyLength(value as ReplyLengthChoice)}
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
          <DropdownMenuItem onClick={onFloat}>
            <IconPictureInPicture />
            {floating ? "Go to floating chat" : "Open as floating chat"}
          </DropdownMenuItem>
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
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onClose}>
          <IconX />
          Close tab
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
