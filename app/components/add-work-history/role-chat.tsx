import { useEffect, useId, useRef, useState } from "react"
import { useFetcher } from "react-router"
import { IconArrowUp, IconCheck, IconLoader2, IconPlus, IconRefresh, IconSparkles } from "@tabler/icons-react"
import { cn } from "cn"

import { useCloseGuardBusy } from "~/components/close-guard"
import { agentName, useAgentChoice, useCanRunAgent } from "~/components/agent-run"
import { Button } from "~/components/ui/button"
import { Textarea } from "~/components/ui/textarea"
import type { RoleChatResult } from "~/routes/api/role-chat/route"
import type { RoleContext } from "~/components/add-work-history/role-wizard-helpers"

type Message = { role: "user" | "assistant"; text: string; bullets?: string[] }

/** Kept in step with role-chat.server.ts. */
const MAX_TEXT = 4000
const MAX_MESSAGES = 40

const GREETING: Message = {
  role: "assistant",
  text: "Tell me about this position: what were you responsible for, and what are you proudest of? I'll ask a few questions and suggest bullets you can add.",
}

/**
 * The role wizard's mini chat with AI, a conversation of its own about the
 * role: the AI asks what you did and what came of it, and proposes bullets,
 * each with an Add button that puts it in the role's list. The whole
 * conversation goes with each message (the server keeps nothing), along
 * with the role's details and bullets so far, read from the wizard then.
 * Uses the agent saved in this browser, like the rest of Anvil.
 */
export function RoleChat({
  context,
  onAdd,
  disabled,
}: {
  context: () => RoleContext
  onAdd: (bullet: string) => void
  disabled?: boolean
}) {
  const canRun = useCanRunAgent()
  const choice = useAgentChoice()
  const agent = choice.agent ?? "claude"
  const who = agent === "claude" ? "Claude" : choice.model || agentName(agent)
  const fetcher = useFetcher<RoleChatResult>()
  const thinking = fetcher.state !== "idle"
  // Closing the popup while a reply is on its way asks first.
  useCloseGuardBusy(thinking)
  const [messages, setMessages] = useState<Message[]>([GREETING])
  const [draft, setDraft] = useState("")
  // Set while a reply is on its way, so an answer from an earlier, abandoned conversation isn't added.
  const waiting = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState<string[]>([])
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const full = messages.length >= MAX_MESSAGES

  const send = (conversation: Message[]) => {
    const { others, ...role } = context()
    setError(null)
    waiting.current = true
    fetcher.submit(
      {
        request: JSON.stringify({
          ...role,
          bullets: others,
          messages: conversation.map(({ role, text }) => ({ role, text })),
        }),
        agent,
        ...(agent !== "claude" && { model: choice.model }),
      },
      { method: "post", action: "/api/role-chat" },
    )
  }

  const submit = () => {
    const text = draft.trim()
    if (!text || thinking || full) return
    const next = [...messages, { role: "user" as const, text }]
    setMessages(next)
    setDraft("")
    send(next)
  }

  // The reply: added to the conversation, or an error to retry.
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || !waiting.current) return
    waiting.current = false
    const data = fetcher.data
    if (data.ok) setMessages((list) => [...list, { role: "assistant", text: data.reply, bullets: data.bullets }])
    else setError(data.error)
  }, [fetcher.state, fetcher.data])

  // Keep the newest message in view.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" })
  }, [messages.length, thinking, error])

  if (!canRun) {
    return (
      <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        To chat with AI about this position, install Claude Code or add an AI provider in Settings. Meanwhile, Guided works
        without it.
      </p>
    )
  }

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
        <h3 id={`${id}-title`} className="flex items-center gap-1.5 text-xs font-medium">
          <IconSparkles className="size-3.5 text-primary" />
          Chatting with {who}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={disabled || thinking || messages.length === 1}
          onClick={() => {
            waiting.current = false
            setMessages([GREETING])
            setAdded([])
            setError(null)
          }}
        >
          <IconRefresh />
          Start over
        </Button>
      </div>

      <div
        ref={list}
        role="log"
        aria-label={`Conversation with ${who}`}
        aria-live="polite"
        className="flex max-h-80 min-h-40 flex-col gap-3 overflow-y-auto p-3"
      >
        {messages.map((message, i) => (
          <div key={i} className={cn("flex flex-col gap-2", message.role === "user" ? "items-end" : "items-start")}>
            <p
              className={cn(
                "max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                message.role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted",
              )}
            >
              <span className="sr-only">{message.role === "user" ? "You: " : `${who}: `}</span>
              {message.text}
            </p>
            {message.bullets && message.bullets.length > 0 && (
              <ul className="flex w-full flex-col gap-1.5 ps-2" aria-label="Suggested bullets">
                {message.bullets.map((bullet) => {
                  const done = added.includes(bullet)
                  return (
                    <li key={bullet} className="flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1">{bullet}</span>
                      <Button
                        type="button"
                        variant={done ? "ghost" : "outline"}
                        size="xs"
                        disabled={done || disabled}
                        aria-label={done ? `Added: ${bullet}` : `Add: ${bullet}`}
                        onClick={() => {
                          onAdd(bullet)
                          setAdded((list) => [...list, bullet])
                        }}
                      >
                        {done ? <IconCheck /> : <IconPlus />}
                        {done ? "Added" : "Add"}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ))}
        {thinking && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <IconLoader2 className="size-3.5 animate-spin" />
            {who} is thinking…
          </p>
        )}
        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
            <span>{error}</span>
            <Button type="button" variant="outline" size="xs" disabled={disabled} onClick={() => send(messages)}>
              Try again
            </Button>
          </div>
        )}
      </div>

      <div className="flex items-end gap-2 border-t p-2">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter starts a new line.
            if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
          rows={1}
          maxLength={MAX_TEXT}
          placeholder={full ? "This chat is full. Start over to keep going." : "Write a message…"}
          aria-label={`Message to ${who}`}
          readOnly={disabled || full}
          className="max-h-32 min-h-0 border-transparent bg-transparent shadow-none focus-visible:border-input"
        />
        <Button
          type="button"
          size="icon-sm"
          aria-label="Send"
          disabled={disabled || thinking || full || !draft.trim()}
          onClick={submit}
        >
          <IconArrowUp />
        </Button>
      </div>
    </section>
  )
}
