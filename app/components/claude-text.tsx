import { cloneElement, useRef, useState } from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { IconCheck, IconCopy, IconSparkles } from "@tabler/icons-react"
import { cn } from "cn"

import { openClaudeChat, useClaudeChatAvailable } from "~/components/app-shell/claude-chat"
import { Popover, PopoverTrigger } from "~/components/ui/popover"

/** Where the pointer was, relative to the text's top-left corner, so the menu stays put if the page scrolls. */
type Point = { dx: number; dy: number }

/** Whether an open came from a mouse or pen at a real position (not touch, not the keyboard). */
function pointerPosition(event: Event | undefined): { x: number; y: number } | null {
  if (!(event instanceof MouseEvent)) return null
  if (event instanceof PointerEvent && event.pointerType === "touch") return null
  // A click the keyboard fired (Enter on the text) has no position.
  if (event.type === "click" && event.detail === 0) return null
  return { x: event.clientX, y: event.clientY }
}

/**
 * Text that suggests rewriting it with Claude: it highlights on hover, and
 * hovering (or tapping, or right-clicking) opens a small menu of actions, like
 * a context menu. With a mouse or pen the menu opens at the pointer; on touch
 * screens and from the keyboard, under the text. "Rewrite with Claude" opens the chat with a
 * request about this text, ready to send. Without the chat it's plain text.
 *
 * @example
 * <ClaudeText text={profile.summary} what="the summary on my master resume" render={<p className="leading-relaxed" />} />
 */
export function ClaudeText({
  text,
  what,
  render = <span />,
  className,
}: {
  text: string
  /** What the text is, for the message to Claude: "the summary on my master resume". */
  what: string
  /** The element the text renders as (a <span> by default); its props are kept. */
  render?: React.ReactElement<{ className?: string; children?: React.ReactNode }>
  className?: string
}) {
  const chat = useClaudeChatAvailable()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [point, setPoint] = useState<Point | null>(null)
  // Typed as the trigger's default <button>; it's the render element, and only its box is read.
  const triggerRef = useRef<HTMLButtonElement>(null)
  // Last mouse position over the text: a hover opens after a delay, by when the pointer has moved on.
  const lastPointer = useRef<{ x: number; y: number } | null>(null)

  /** Open, at the pointer when there's one. */
  const openAt = (position: { x: number; y: number } | null) => {
    const rect = triggerRef.current?.getBoundingClientRect()
    setPoint(position && rect ? { dx: position.x - rect.left, dy: position.y - rect.top } : null)
    setOpen(true)
  }

  // A zero-size box at the pointer, moving with the text.
  const anchor = point
    ? {
        getBoundingClientRect: () => {
          const rect = triggerRef.current!.getBoundingClientRect()
          return new DOMRect(rect.left + point.dx, rect.top + point.dy, 0, 0)
        },
        contextElement: triggerRef.current ?? undefined,
      }
    : undefined

  if (!chat) return cloneElement(render, { className: cn(render.props.className, className) }, text)

  const rewrite = () => {
    setOpen(false)
    openClaudeChat(
      `Help me rewrite ${what}. Here it is now:\n\n"${text}"\n\nBase it only on my profile, ask me for anything you need to know, give me a couple of options, and wait for my OK before you save.`,
    )
  }
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => {
      setCopied(false)
      setOpen(false)
    }, 800)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        if (!next) return setOpen(false)
        // Only a mouse or pen hovers. Its event is from when the hover began; use where the pointer is now.
        if (details.reason === "trigger-hover") return openAt(lastPointer.current ?? pointerPosition(details.event))
        openAt(pointerPosition(details.event))
      }}
    >
      <PopoverTrigger
        ref={triggerRef}
        openOnHover
        delay={400}
        closeDelay={150}
        nativeButton={false}
        render={render}
        onPointerMove={(e) => {
          if (e.pointerType !== "touch") lastPointer.current = { x: e.clientX, y: e.clientY }
        }}
        // Right-click opens this menu, at the pointer, instead of the browser's.
        onContextMenu={(e) => {
          e.preventDefault()
          openAt(pointerPosition(e.nativeEvent))
        }}
        // Base UI merges these with the render element's own className.
        className={cn(
          "-mx-1.5 cursor-pointer rounded-md px-1.5 box-decoration-clone transition-colors outline-none",
          "hover:bg-primary/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 data-popup-open:bg-primary/15",
          className,
        )}
      >
        {text}
      </PopoverTrigger>
      {/* The ui/ PopoverContent can't take an anchor, so this builds the same popup from Base UI's parts. */}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          anchor={anchor}
          side="bottom"
          align="start"
          sideOffset={point ? 8 : 4}
          className="isolate z-50 outline-none"
        >
          <PopoverPrimitive.Popup className="z-50 flex min-w-48 origin-(--transform-origin) flex-col rounded-2xl bg-popover p-1 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/5 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 dark:ring-foreground/10">
            <MenuItem onClick={rewrite}>
              <IconSparkles className="text-primary" />
              Rewrite with Claude
            </MenuItem>
            <MenuItem onClick={copy}>
              {copied ? <IconCheck /> : <IconCopy />}
              {copied ? "Copied" : "Copy text"}
            </MenuItem>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </Popover>
  )
}

function MenuItem({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-start text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent [&_svg]:size-4 [&_svg]:shrink-0"
    >
      {children}
    </button>
  )
}
