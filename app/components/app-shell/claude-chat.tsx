import { useCallback, useEffect, useRef, useState } from "react"
import { useFetcher, useMatches, useRevalidator, useRouteLoaderData } from "react-router"
import {
  IconAlertTriangle,
  IconExternalLink,
  IconLoader2,
  IconLogin2,
  IconMessageCircle,
  IconPlayerStopFilled,
  IconPlus,
  IconSend2,
  IconShieldQuestion,
} from "@tabler/icons-react"

import { cn } from "cn"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "~/components/ui/sheet"
import { Textarea } from "~/components/ui/textarea"
import { chatBubbleRule, DEFAULT_CHAT_BUTTONS } from "~/lib/chat-buttons"
import { useT } from "~/lib/i18n"
import type { loader as rootLoader } from "~/root"
import type { ChatPermissionView, ChatView } from "~/routes/api/chat/route"
import type { ClaudeLoginView } from "~/routes/api/claude/login/route"

const POLL_MS = 1000
const LOGIN_POLL_MS = 2000

type ChatContext = { applicationId: number | null; label: string }

/**
 * What the chat is about: the application whose page is open, or else the
 * resume.
 */
function useChatContext(): ChatContext {
  const matches = useMatches()
  const page = matches.find((m) => m.id === "routes/applications/edit/route")
  const app = (page?.loaderData as { application?: { id: number; role: string; company: string } } | undefined)?.application
  return app
    ? { applicationId: app.id, label: `${app.role} at ${app.company}` }
    : { applicationId: null, label: "Your resume" }
}

const OPEN_EVENT = "anvil:open-chat"

/** Whether the chat is available: Anvil is open on this computer with Claude Code installed and turned on. */
export function useClaudeChatAvailable(): boolean {
  return useRouteLoaderData<typeof rootLoader>("root")?.agents.claude ?? false
}

/**
 * Opens the chat panel from anywhere on the page, with `draft` typed into the
 * message box for the user to send or edit. Does nothing when the chat isn't
 * available (check with useClaudeChatAvailable).
 */
export function openClaudeChat(draft?: string) {
  window.dispatchEvent(new CustomEvent<{ draft?: string }>(OPEN_EVENT, { detail: { draft } }))
}

/** The chat the open panel shows: whether Claude is answering in it, and whether it has any messages yet. */
type OnActivity = (chatId: number, running: boolean, hasMessages: boolean) => void

/**
 * Whether Claude is answering in a chat, kept by the header button so it
 * survives the panel closing. The open panel reports each chat it shows
 * starting or stopping; while the panel is closed, this checks on the chat
 * itself. An answer that ends with the panel closed leaves `finished` set
 * (and reloads the page's data, as the panel would) until the panel opens.
 * `hasChat` is whether the last chat the panel showed has messages: a
 * conversation to get back to.
 */
function useChatActivity(open: boolean) {
  // The chat Claude is answering in, if any.
  const [active, setActive] = useState<number | null>(null)
  const [finished, setFinished] = useState(false)
  const [hasChat, setHasChat] = useState(false)
  const poll = useFetcher<ChatView>()
  const { load } = poll
  const { revalidate } = useRevalidator()

  const onActivity = useCallback<OnActivity>((chatId, running, hasMessages) => {
    setHasChat(hasMessages)
    if (running) setActive(chatId)
    else setActive((now) => (now === chatId ? null : now))
  }, [])

  // Closed while Claude answers: check on the chat until it's done.
  useEffect(() => {
    if (open || active === null || poll.state !== "idle") return
    const fresh = poll.data?.chat?.id === active
    if (fresh && !poll.data!.running) {
      setActive(null)
      setFinished(true)
      revalidate()
      return
    }
    const t = setTimeout(() => load(`/api/chat?chat=${active}`), fresh ? POLL_MS : 0)
    return () => clearTimeout(t)
  }, [open, active, poll.state, poll.data, load, revalidate])

  // Opening the panel shows the answer: nothing left to point out.
  useEffect(() => {
    if (open) setFinished(false)
  }, [open])

  return { working: active !== null, finished, hasChat, onActivity }
}

/**
 * The header button that opens a chat with Claude Code. Shown only when
 * Anvil is open on this computer with Claude Code installed and turned on.
 * While Claude answers, a streak runs around its border; an answer that
 * ends while the panel is closed leaves a bouncing dot on it until it's opened.
 * With a conversation going and the panel closed, a round button in the
 * bottom-right corner opens it too (ChatBubble). Settings → General picks
 * which of the two show, and when the corner one does (chatBubbleRule).
 */
export function ClaudeChatButton() {
  const t = useT()
  const claude = useClaudeChatAvailable()
  const [open, setOpen] = useState(false)
  // A message another part of the page asked to start with (openClaudeChat).
  const [draft, setDraft] = useState<string>()
  const { working, finished, hasChat, onActivity } = useChatActivity(open)
  const root = useRouteLoaderData<typeof rootLoader>("root")
  const buttons = root?.chatButtons ?? DEFAULT_CHAT_BUTTONS
  const bubble = chatBubbleRule(root?.chatBubble ?? null, buttons)
  const showHeader = buttons !== "corner"
  const showCorner =
    buttons !== "header" &&
    (bubble === "always" || working || finished || (bubble === "chat" && hasChat))

  useEffect(() => {
    const onOpen = (e: Event) => {
      setDraft((e as CustomEvent<{ draft?: string }>).detail?.draft)
      setOpen(true)
    }
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  if (!claude) return null
  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setDraft(undefined)
        }}
      >
        {showHeader && (
          <SheetTrigger render={<Button variant="outline" size="sm" className={cn("relative", working && "run-border")} />}>
            <IconMessageCircle />
            <span className="hidden sm:inline">{t("shell.chat")}</span>
            <span className="sm:hidden">{t("shell.chatShort")}</span>
            {working && <span className="sr-only">{t("shell.chatWorking")}</span>}
            {finished && (
              <>
                <span
                  aria-hidden
                  className="absolute -top-1.5 -end-1.5 size-3.5 animate-bounce rounded-full bg-destructive ring-2 ring-background"
                />
                <span className="sr-only">{t("shell.chatFinished")}</span>
              </>
            )}
          </SheetTrigger>
        )}
        <SheetContent side="right" className="w-full gap-0 data-[side=right]:sm:max-w-lg">
          {open && <ChatPanel initialDraft={draft} onActivity={onActivity} />}
        </SheetContent>
      </Sheet>
      {!open && showCorner && (
        <ChatBubble working={working} finished={finished} onOpen={() => setOpen(true)} />
      )}
    </>
  )
}

/**
 * The round button in the bottom-right corner, back to the conversation.
 * While Claude answers, the same streak as the header button runs around it
 * (just outside its edge, where it shows against the page); after, a bouncing
 * dot if the answer ended while the panel was closed.
 */
function ChatBubble({ working, finished, onOpen }: { working: boolean; finished: boolean; onOpen: () => void }) {
  const t = useT()
  const label = working ? t("shell.chatWorking") : finished ? t("shell.chatFinished") : t("shell.chat")
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      title={label}
      className={cn(
        "fixed end-6 bottom-6 z-40 flex size-14 items-center justify-center rounded-full outline-none",
        "animate-in fade-in-0 zoom-in-75 duration-200",
        "transition-transform hover:scale-105 active:scale-95 focus-visible:ring-3 focus-visible:ring-ring/40",
        "bg-primary text-primary-foreground shadow-lg shadow-primary/30",
        working && "run-border [--run-inset:-8px]",
      )}
    >
      <IconMessageCircle className="size-6" />
      {finished && (
        <span
          aria-hidden
          className="absolute -top-0.5 -end-0.5 size-4 animate-bounce rounded-full bg-destructive ring-3 ring-background"
        />
      )}
    </button>
  )
}

function ChatPanel({ initialDraft, onActivity }: { initialDraft?: string; onActivity: OnActivity }) {
  const context = useChatContext()
  const login = useFetcher<ClaudeLoginView>({ key: "claude-login" })
  const { load: loadLogin } = login

  useEffect(() => {
    loadLogin("/api/claude/login")
  }, [loadLogin])

  // Follow a sign-in in progress until it finishes.
  const waiting = login.data?.login.status === "waiting"
  useEffect(() => {
    if (!waiting || login.state !== "idle") return
    const t = setTimeout(() => loadLogin("/api/claude/login"), LOGIN_POLL_MS)
    return () => clearTimeout(t)
  }, [waiting, login.state, login.data, loadLogin])

  const auth = login.data?.auth

  return (
    <>
      <SheetHeader className="border-b pe-14">
        <SheetTitle>Chat with Claude</SheetTitle>
        <SheetDescription className="truncate">About: {context.label}</SheetDescription>
      </SheetHeader>
      {!login.data ? (
        <div className="flex flex-1 items-center justify-center text-muted-foreground">
          <IconLoader2 className="animate-spin" aria-label="Loading" />
        </div>
      ) : auth?.loggedIn ? (
        <Conversation
          key={context.applicationId ?? "profile"}
          context={context}
          account={auth}
          initialDraft={initialDraft}
          onActivity={onActivity}
        />
      ) : (
        <SignIn view={login.data} fetcher={login} />
      )}
    </>
  )
}

/** Signing Claude Code in from the app, with `claude auth login`. */
function SignIn({ view, fetcher }: { view: ClaudeLoginView; fetcher: ReturnType<typeof useFetcher<ClaudeLoginView>> }) {
  const { login } = view
  const busy = fetcher.state !== "idle"
  const [code, setCode] = useState("")
  const post = (intent: string, extra: Record<string, string> = {}) =>
    fetcher.submit({ intent, ...extra }, { method: "post", action: "/api/claude/login" })

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
      <div className="flex gap-3 rounded-xl border p-4">
        <IconLogin2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="font-medium">Sign in to Claude to chat</p>
          <p className="text-muted-foreground">
            Claude Code on this computer isn't signed in. Sign in with your Claude account: Claude Code keeps the
            sign-in, and Anvil never sees your password or tokens.
          </p>
        </div>
      </div>

      {login.status === "waiting" ? (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="flex items-center gap-2 font-medium">
            <IconLoader2 className="size-4 animate-spin" aria-hidden />
            Finish signing in in your browser
          </p>
          <p className="text-muted-foreground">
            A sign-in page should have opened in a new browser tab. This updates by itself once you're signed in.
          </p>
          {login.url && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              nativeButton={false}
              render={<a href={login.url} target="_blank" rel="noreferrer" />}
            >
              <IconExternalLink />
              Open the sign-in page
            </Button>
          )}
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (code.trim()) post("code", { code })
              setCode("")
            }}
          >
            <label htmlFor="claude-login-code" className="text-xs text-muted-foreground">
              If the page shows a code, paste it here
            </label>
            <div className="flex gap-2">
              <Input
                id="claude-login-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="font-mono text-xs"
              />
              <Button type="submit" variant="secondary" disabled={!code.trim() || busy}>
                Send code
              </Button>
            </div>
          </form>
          <Button variant="ghost" size="sm" className="self-start" onClick={() => post("cancel")} disabled={busy}>
            Cancel
          </Button>
        </div>
      ) : (
        <>
          {login.status === "failed" && (
            <p className="flex gap-2 text-destructive">
              <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              Signing in didn't finish{login.message ? `: ${login.message}` : "."}
            </p>
          )}
          <Button className="self-start" onClick={() => post("start")} disabled={busy}>
            {busy ? <IconLoader2 className="animate-spin" /> : <IconLogin2 />}
            Sign in to Claude
          </Button>
          <p className="text-xs text-muted-foreground">
            Or run <code className="rounded bg-muted px-1">claude auth login</code> in a terminal, then open this panel
            again.
          </p>
        </>
      )}
    </div>
  )
}

function Conversation({
  context,
  account,
  initialDraft,
  onActivity,
}: {
  context: ChatContext
  account: ClaudeLoginView["auth"]
  /** A message to start with in the box, unsent. */
  initialDraft?: string
  /** Told when Claude starts or stops answering, so the header button can show it. */
  onActivity: OnActivity
}) {
  const fetcher = useFetcher<ChatView>()
  const { load, submit } = fetcher
  const { revalidate } = useRevalidator()
  const [draft, setDraft] = useState(initialDraft ?? "")
  const listRef = useRef<HTMLDivElement>(null)
  const wasRunning = useRef(false)

  const view = fetcher.data
  const chatId = view?.chat?.id ?? null
  const running = view?.running ?? false
  const sending = fetcher.state === "submitting"

  useEffect(() => {
    const query = context.applicationId ? `?applicationId=${context.applicationId}` : ""
    load(`/api/chat${query}`)
  }, [context.applicationId, load])

  // Poll while Claude answers. When it finishes, reload the page's data so
  // anything Claude saved shows up.
  useEffect(() => {
    if (running) {
      wasRunning.current = true
      if (fetcher.state !== "idle" || !chatId) return
      const t = setTimeout(() => load(`/api/chat?chat=${chatId}`), POLL_MS)
      return () => clearTimeout(t)
    }
    if (wasRunning.current) {
      wasRunning.current = false
      revalidate()
    }
  }, [running, chatId, fetcher.state, view, load, revalidate])

  // Tell the header button, which keeps track once the panel closes.
  useEffect(() => {
    if (chatId !== null) onActivity(chatId, running, (view?.messages.length ?? 0) > 0)
  }, [chatId, running, view?.messages.length, onActivity])

  // Keep the newest message in view.
  const last = view?.messages.at(-1)
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [view?.messages.length, last?.text, view?.permissions.length])

  const post = (fields: Record<string, string>) => submit(fields, { method: "post", action: "/api/chat" })

  const send = () => {
    const message = draft.trim()
    if (!message || running || sending) return
    post({
      intent: "send",
      message,
      ...(chatId ? { chatId: String(chatId) } : {}),
      ...(context.applicationId ? { applicationId: String(context.applicationId) } : {}),
    })
    setDraft("")
  }

  const messages = view?.messages ?? []

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2 text-xs text-muted-foreground">
        <span className="truncate">
          Signed in{account.email ? ` as ${account.email}` : ""}
          {account.plan ? ` · ${account.plan}` : ""}
        </span>
        <Button
          variant="ghost"
          size="xs"
          disabled={running || sending || messages.length === 0}
          onClick={() =>
            post({ intent: "new", ...(context.applicationId ? { applicationId: String(context.applicationId) } : {}) })
          }
        >
          <IconPlus />
          New chat
        </Button>
      </div>

      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        {!view ? (
          <div className="flex flex-1 items-center justify-center text-muted-foreground">
            <IconLoader2 className="animate-spin" aria-label="Loading" />
          </div>
        ) : messages.length === 0 ? (
          <EmptyState context={context} onPick={setDraft} />
        ) : (
          messages.map((m) =>
            m.role === "user" ? (
              <p
                key={m.id}
                className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-primary px-3 py-2 whitespace-pre-wrap text-primary-foreground"
              >
                {m.text}
              </p>
            ) : (
              <AssistantMessage key={m.id} message={m} />
            ),
          )
        )}
        {view?.permissions.map((p) => (
          <PermissionCard
            key={p.id}
            request={p}
            disabled={sending}
            onDecide={(decision) =>
              post({ intent: "permission", chatId: String(chatId), permissionId: String(p.id), decision })
            }
          />
        ))}
      </div>

      <form
        className="flex flex-col gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        {view?.error && <p className="text-xs text-destructive">{view.error}</p>}
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={running ? "Claude is answering…" : "Ask Claude about your resume…"}
          aria-label="Message"
          className="max-h-48"
        />
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Enter to send, Shift+Enter for a new line</p>
          {running ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => post({ intent: "stop", chatId: String(chatId) })}
            >
              <IconPlayerStopFilled />
              Stop
            </Button>
          ) : (
            <Button type="submit" size="sm" disabled={!draft.trim() || sending}>
              {sending ? <IconLoader2 className="animate-spin" /> : <IconSend2 />}
              Send
            </Button>
          )}
        </div>
      </form>
    </>
  )
}

function EmptyState({ context, onPick }: { context: ChatContext; onPick: (text: string) => void }) {
  const ideas =
    context.applicationId === null
      ? [
          "Review my resume and tell me the 3 changes that would help most.",
          "Which of my bullets are missing numbers?",
          "Turn the resume I uploaded into my profile.",
        ]
      : [
          "How well does my resume match this job? What's missing?",
          "Tailor my resume for this job.",
          "Which of my projects fit this role best?",
        ]
  return (
    <div className="flex flex-1 flex-col justify-end gap-3">
      <p className="text-muted-foreground">
        Ask Claude anything about {context.applicationId === null ? "your resume" : "this application"}. It can read
        your Anvil data; before it changes anything, it asks you here.
      </p>
      <div className="flex flex-col gap-2">
        {ideas.map((idea) => (
          <Button
            key={idea}
            variant="outline"
            size="sm"
            className="h-auto justify-start py-2 text-left whitespace-normal"
            onClick={() => onPick(idea)}
          >
            {idea}
          </Button>
        ))}
      </div>
    </div>
  )
}

function AssistantMessage({ message }: { message: ChatView["messages"][number] }) {
  const running = message.status === "running"
  return (
    <div className="flex max-w-[92%] flex-col gap-1.5 self-start">
      {message.steps.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
          {message.steps.map((step, i) => (
            <li key={i}>· {step}</li>
          ))}
        </ul>
      )}
      {message.text ? (
        <p
          className={
            "rounded-2xl rounded-bl-md px-3 py-2 whitespace-pre-wrap " +
            (message.status === "failed" ? "border border-destructive/40 bg-destructive/5" : "bg-muted")
          }
        >
          {message.text}
        </p>
      ) : null}
      {running && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <IconLoader2 className="size-3.5 animate-spin" aria-hidden />
          {message.text ? "Writing…" : "Thinking…"}
        </p>
      )}
      {message.status === "stopped" && <p className="text-xs text-muted-foreground">Stopped</p>}
    </div>
  )
}

function PermissionCard({
  request,
  disabled,
  onDecide,
}: {
  request: ChatPermissionView
  disabled: boolean
  onDecide: (decision: "allow" | "always" | "deny") => void
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3" role="alertdialog">
      <p className="flex gap-2">
        <IconShieldQuestion className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        <span>
          <span className="font-medium">Claude wants to:</span> {request.title}
        </span>
      </p>
      <details className="text-xs">
        <summary className="cursor-pointer text-muted-foreground">Details</summary>
        <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-muted p-2 whitespace-pre-wrap">{request.details}</pre>
      </details>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={disabled} onClick={() => onDecide("allow")}>
          Allow
        </Button>
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => onDecide("always")}>
          Allow for this chat
        </Button>
        <Button size="sm" variant="destructive" disabled={disabled} onClick={() => onDecide("deny")}>
          Deny
        </Button>
      </div>
    </div>
  )
}
