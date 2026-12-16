import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { useFetcher, useMatches, useRevalidator, useRouteLoaderData } from "react-router"
import {
  IconAlertTriangle,
  IconExternalLink,
  IconLoader2,
  IconLogin2,
  IconMessageChatbot,
  IconPlayerStopFilled,
  IconPlus,
  IconSend2,
  IconSettings,
  IconShieldQuestion,
  IconX,
} from "@tabler/icons-react"

import { cn } from "cn"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "~/components/ui/sheet"
import { Tabs, TabsContent } from "~/components/ui/tabs"
import { Textarea } from "~/components/ui/textarea"
import { chatBubbleRule, DEFAULT_CHAT_BUTTONS } from "~/lib/chat-buttons"
import { useT } from "~/lib/i18n"
import type { loader as rootLoader } from "~/root"
import type { ChatSettings } from "~/lib/chat-settings"
import type { ChatPermissionView, ChatTabsView, ChatView } from "~/routes/api/chat/route"
import type { ClaudeLoginView } from "~/routes/api/claude/login/route"
import { ChatActionsMenu } from "./chat/chat-actions-menu"
import { ChatNudge } from "./chat/chat-nudge"
import { ChatSettingsTab } from "./chat/chat-settings-tab"
import { ChatTabRail, type RailChat } from "./chat/chat-tab-rail"
import { lastPanelChatId, SETTINGS_TAB, useOpenChats, type ChatTab } from "./chat/use-open-chats"
import { usePanelWidth } from "./chat/use-panel-width"
import { useResizable } from "./chat/use-resizable"
import { AttachButton, AttachmentChips, DropOverlay, sendForm, useChatAttachments } from "./chat/chat-attachments"
import { floatingChatIds, focusFloatingChat, useFloatingChatIds, useRegisterFloatingChat } from "./chat/floating-chats"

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
const FLOAT_EVENT = "anvil:float-chat"

/** Whether the chat is available: Anvil is open on this computer with Claude Code installed and turned on. */
export function useAgentChatAvailable(): boolean {
  return useRouteLoaderData<typeof rootLoader>("root")?.agents.claude ?? false
}

type OpenDetail = { draft?: string; chatId?: number }

/**
 * Opens the chat panel from anywhere on the page, with `draft` typed into the
 * message box for the user to send or edit, on `chatId`'s tab if given (else the
 * page's latest chat). Does nothing when the chat isn't available (check with
 * useAgentChatAvailable).
 */
export function openAgentChat(draft?: string, chatId?: number) {
  window.dispatchEvent(new CustomEvent<OpenDetail>(OPEN_EVENT, { detail: { draft, chatId } }))
}

/**
 * Shows `chatId` in a floating window and closes the panel; the panel's chat menu calls it. If
 * the chat already floats, goes to that window instead of opening another.
 */
function floatAgentChat(chatId: number) {
  window.dispatchEvent(new CustomEvent<{ chatId: number }>(FLOAT_EVENT, { detail: { chatId } }))
}

/**
 * What the open panel reports to the header button: the open chats Claude is answering in, and
 * whether any open chat has messages (a conversation to get back to).
 */
type OnActivity = (running: number[], hasChat: boolean) => void

const sameIds = (a: number[], b: number[]) => a.length === b.length && a.every((id, i) => id === b[i])

/**
 * Whether Claude is answering in any chat, kept by the header button so it
 * survives the panel closing. The open panel reports the chats answering;
 * while the panel is closed, this checks on them itself. An answer that ends
 * with the panel closed leaves `finished` set (and reloads the page's data, as
 * the panel would) until the panel opens. `hasChat` is whether the panel's
 * open chats have messages: a conversation to get back to.
 */
function useChatActivity(open: boolean) {
  // The chats Claude is answering in.
  const [active, setActive] = useState<number[]>([])
  const [finished, setFinished] = useState(false)
  const [hasChat, setHasChat] = useState(false)
  const poll = useFetcher<ChatTabsView>()
  const { load } = poll
  // Which chats the last check asked about, to tell a fresh answer from an old one.
  const polled = useRef("")
  const { revalidate } = useRevalidator()

  const onActivity = useCallback<OnActivity>((running, has) => {
    setHasChat(has)
    setActive((now) => (sameIds(now, running) ? now : running))
  }, [])

  // Closed while Claude answers: check on the chats until they're done.
  useEffect(() => {
    if (open || active.length === 0 || poll.state !== "idle") return
    const key = active.join(",")
    const fresh = poll.data !== undefined && polled.current === key
    if (fresh) {
      const still = poll.data!.open.filter((c) => c.running).map((c) => c.id)
      if (still.length < active.length) {
        setActive(still)
        setFinished(true)
        revalidate()
        return
      }
    }
    const t = setTimeout(
      () => {
        polled.current = key
        load(`/api/chat?chats=1&ids=${key}`)
      },
      fresh ? POLL_MS : 0,
    )
    return () => clearTimeout(t)
  }, [open, active, poll.state, poll.data, load, revalidate])

  // Opening the panel shows the answer: nothing left to point out.
  useEffect(() => {
    if (open) setFinished(false)
  }, [open])

  return { working: active.length > 0, finished, hasChat, active, onActivity }
}

/** What the header button needs from the chat host (AgentChatProvider). */
type ChatHost = {
  /** The chat can be used: Claude Code installed and turned on, Anvil open on this computer. */
  available: boolean
  /** Settings → General shows the header button. */
  showHeader: boolean
  working: boolean
  finished: boolean
  panelOpen: boolean
  openPanel: () => void
  /** Called by each page's AppShell while it's mounted: the chat only shows on those pages. */
  registerShell: () => () => void
}

const ChatHostContext = createContext<ChatHost | null>(null)

/**
 * Holds the chat for the whole app, at the root, so navigating between pages
 * keeps it as it is: the panel, a chat floated out of it, and the mini chat
 * the corner button opens (open or not, moved and resized, mid-conversation).
 * It only shows on pages with the app shell (AppShell registers them), not on
 * the landing page or onboarding.
 *
 * Shown only when Anvil is open on this computer with Claude Code installed
 * and turned on. While the AI answers, a streak runs around the header button
 * (AgentChatButton); an answer that ends while the chat is closed leaves a
 * bouncing dot on it until it's opened. With a conversation going and the
 * panel closed, a round button in the bottom-right corner opens a mini chat
 * beside it that can be moved and resized (ChatBubble, FloatingAgentChat).
 * Settings → General picks which of the two buttons show, and when the corner
 * one does (chatBubbleRule).
 */
export function AgentChatProvider({ children }: { children: React.ReactNode }) {
  const t = useT()
  const claude = useAgentChatAvailable()
  const [open, setOpen] = useState(false)
  // A message another part of the page asked to start with, and the chat to show (openAgentChat).
  const [draft, setDraft] = useState<string>()
  const [startChatId, setStartChatId] = useState<number>()
  // The chat shown in the floating window the panel's menu opens (floatAgentChat).
  const [floating, setFloating] = useState<{ chatId: number; open: boolean } | null>(null)
  // A floating window to go to once the panel has closed, instead of the panel's button.
  const focusAfterClose = useRef<number | null>(null)
  // The panel's width, dragged from its inner edge and remembered in this browser.
  const panelRef = useRef<HTMLDivElement>(null)
  const panelWidth = usePanelWidth(panelRef)
  // The movable mini chat the corner button opens: which chat it shows, picked when it opens.
  const [mini, setMini] = useState<{ open: boolean; chatId?: number }>({ open: false })
  const { working, finished, hasChat, active, onActivity } = useChatActivity(open || mini.open)
  // The panel opening takes over from the mini chat.
  useEffect(() => {
    if (open) setMini((now) => (now.open ? { ...now, open: false } : now))
  }, [open])
  const root = useRouteLoaderData<typeof rootLoader>("root")
  const buttons = root?.chatButtons ?? DEFAULT_CHAT_BUTTONS
  const bubble = chatBubbleRule(root?.chatBubble ?? null, buttons)
  const showHeader = buttons !== "corner"
  const showCorner =
    buttons !== "header" &&
    (bubble === "always" || working || finished || (bubble === "chat" && hasChat))

  // How many app shells are mounted: one while on a page that has one. Going from page to page the
  // old shell unmounts and the new one mounts in the same commit, so the chat never blinks out.
  const [shells, setShells] = useState(0)
  const registerShell = useCallback(() => {
    setShells((n) => n + 1)
    return () => setShells((n) => n - 1)
  }, [])

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<OpenDetail>).detail
      setDraft(detail?.draft)
      setStartChatId(detail?.chatId)
      setOpen(true)
    }
    const onFloat = (e: Event) => {
      const { chatId } = (e as CustomEvent<{ chatId: number }>).detail
      // Not floating yet: open it here. Either way, focus goes to its window once the panel is out of the way.
      if (!floatingChatIds().has(chatId)) setFloating({ chatId, open: true })
      focusAfterClose.current = chatId
      setOpen(false)
    }
    window.addEventListener(OPEN_EVENT, onOpen)
    window.addEventListener(FLOAT_EVENT, onFloat)
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen)
      window.removeEventListener(FLOAT_EVENT, onFloat)
    }
  }, [])

  const openPanel = useCallback(() => setOpen(true), [])
  const host = useMemo<ChatHost>(
    () => ({ available: claude, showHeader, working, finished, panelOpen: open, openPanel, registerShell }),
    [claude, showHeader, working, finished, open, openPanel, registerShell],
  )

  return (
    <ChatHostContext.Provider value={host}>
      {children}
      {claude && shells > 0 && (
        <>
          <Sheet
            open={open}
            onOpenChange={(next) => {
              setOpen(next)
              if (!next) {
                setDraft(undefined)
                setStartChatId(undefined)
              }
            }}
          >
            <SheetContent
              ref={panelRef}
              side="right"
              // 36rem (max-w-xl) until the user drags it wider or narrower; always leaving some page beside it.
              className="w-full gap-0 data-[side=right]:sm:w-[var(--chat-width,36rem)] data-[side=right]:sm:max-w-[calc(100vw-3rem)]"
              style={panelWidth.style}
              // Closed to go to a floating chat: focus goes there, not back to the header button.
              finalFocus={() => {
                const chatId = focusAfterClose.current
                focusAfterClose.current = null
                return chatId === null || !focusFloatingChat(chatId)
              }}
            >
              {/* The inner edge: drag it (or use the arrow keys) to resize the panel. Not on a phone, where it fills the screen. */}
              <div
                {...panelWidth.handleProps}
                role="separator"
                aria-orientation="vertical"
                aria-label={t("shell.resizeChat")}
                aria-valuenow={panelWidth.width ?? undefined}
                aria-valuemin={panelWidth.minWidth}
                tabIndex={0}
                title={t("shell.resizeChat")}
                className={cn(
                  "absolute inset-y-0 left-0 z-20 hidden w-3 -translate-x-1/2 cursor-ew-resize touch-none outline-none sm:block",
                  // A line on the edge while hovered, dragged or focused.
                  "after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:bg-primary after:opacity-0 after:transition-opacity",
                  "hover:after:opacity-60 focus-visible:after:opacity-100 active:after:opacity-100",
                )}
              />
              {open && <ChatPanel initialDraft={draft} initialChatId={startChatId} onActivity={onActivity} />}
            </SheetContent>
          </Sheet>
          {floating && (
            <FloatingAgentChat
              key={floating.chatId}
              chatId={floating.chatId}
              open={floating.open}
              onOpenChange={(next) => setFloating((now) => (now ? { ...now, open: next } : now))}
            />
          )}
          {/*
            The corner button opens a mini chat beside it, which can be moved and resized: the chat being answered
            in, else the one the panel last showed, else a new one. Kept while the mini chat is open, as its anchor.
          */}
          {!open && (showCorner || mini.open) && (
            <FloatingAgentChat
              key={mini.chatId ?? "new"}
              chatId={mini.chatId}
              side="top"
              align="end"
              open={mini.open}
              onOpenChange={(next) =>
                setMini((now) => (next ? { open: true, chatId: active[0] ?? lastPanelChatId() } : { ...now, open: false }))
              }
              trigger={<ChatBubble working={working} finished={finished} />}
            />
          )}
        </>
      )}
    </ChatHostContext.Provider>
  )
}

/** For AppShell: shows the chat while this page is mounted. */
export function useRegisterChatShell() {
  const registerShell = useContext(ChatHostContext)?.registerShell
  useEffect(() => registerShell?.(), [registerShell])
}

/** The header button that opens the chat panel (the panel itself lives in AgentChatProvider). */
export function AgentChatButton() {
  const t = useT()
  const host = useContext(ChatHostContext)
  if (!host?.available || !host.showHeader) return null
  const { working, finished } = host
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("relative", working && "run-border")}
      aria-haspopup="dialog"
      aria-expanded={host.panelOpen}
      onClick={host.openPanel}
    >
      <IconMessageChatbot />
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
    </Button>
  )
}

/**
 * The round button in the bottom-right corner: it opens the mini chat (the
 * popover's trigger, so Base UI gives it its click and aria props).
 * While Claude answers, the same streak as the header button runs around it
 * (just outside its edge, where it shows against the page); after, a bouncing
 * dot if the answer ended while the panel was closed.
 */
function ChatBubble({
  working,
  finished,
  className,
  ...props
}: { working: boolean; finished: boolean } & React.ComponentProps<"button">) {
  const t = useT()
  const label = working ? t("shell.chatWorking") : finished ? t("shell.chatFinished") : t("shell.chat")
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cn(
        className,
        "fixed end-6 bottom-6 z-40 flex size-14 items-center justify-center rounded-full outline-none",
        "animate-in fade-in-0 zoom-in-75 duration-200",
        "transition-transform hover:scale-105 active:scale-95 focus-visible:ring-3 focus-visible:ring-ring/40",
        "bg-primary text-primary-foreground shadow-lg shadow-primary/30",
        working && "run-border [--run-inset:-8px]",
      )}
    >
      <IconMessageChatbot className="size-6" />
      {finished && (
        <span
          aria-hidden
          className="absolute -top-0.5 -end-0.5 size-4 animate-bounce rounded-full bg-destructive ring-3 ring-background"
        />
      )}
    </button>
  )
}

function ChatPanel({
  initialDraft,
  initialChatId,
  onActivity,
}: {
  initialDraft?: string
  initialChatId?: number
  onActivity: OnActivity
}) {
  const t = useT()
  const context = useChatContext()
  const login = useFetcher<ClaudeLoginView>({ key: "claude-login" })
  const { load: loadLogin } = login
  // What the selected tab is about, for the header.
  const [about, setAbout] = useState(`About: ${context.label}`)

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
        <SheetTitle>{t("shell.chat")}</SheetTitle>
        <SheetDescription className="truncate">{about}</SheetDescription>
      </SheetHeader>
      {!login.data ? (
        <div className="flex flex-1 items-center justify-center text-muted-foreground">
          <IconLoader2 className="animate-spin" aria-label="Loading" />
        </div>
      ) : auth?.loggedIn ? (
        <ChatTabs
          key={context.applicationId ?? "profile"}
          context={context}
          account={auth}
          initialDraft={initialDraft}
          initialChatId={initialChatId}
          onActivity={onActivity}
          onAbout={setAbout}
        />
      ) : (
        <SignIn view={login.data} fetcher={login} />
      )}
    </>
  )
}

const TABS_POLL_MS = 2000

/**
 * The signed-in panel: a strip of tabs down the side (Settings, then the open chats, then "+")
 * and the selected tab next to it. Opening the panel selects the latest chat about the page
 * (starting one if there's none), with `initialDraft` in its box. Only the selected chat is
 * shown; the strip follows the others, so a chat answering in the background shows it.
 */
function ChatTabs({
  context,
  account,
  initialDraft,
  initialChatId,
  onActivity,
  onAbout,
}: {
  context: ChatContext
  account: ClaudeLoginView["auth"]
  initialDraft?: string
  /** The chat to select on opening, instead of the page's latest. */
  initialChatId?: number
  onActivity: OnActivity
  onAbout: (about: string) => void
}) {
  const tabs = useOpenChats()
  const { ids, selected, openChat, select, closeChat, drop } = tabs
  const { revalidate } = useRevalidator()

  // The open chats and recent ones, with the chat settings.
  const list = useFetcher<ChatTabsView>()
  const listed = useRef("")
  // The page's latest chat, looked up once when the panel opens.
  const latest = useFetcher<ChatView>()
  // Starts new chats ("+", or the page has none yet).
  const creator = useFetcher<ChatView>()
  const settingsSaver = useFetcher<ChatTabsView>()

  const [settings, setSettings] = useState<ChatSettings | null>(null)
  const [draftFor, setDraftFor] = useState<{ chatId: number; text: string } | null>(null)
  const [unread, setUnread] = useState<number[]>([])
  // The selected chat's own view is fresher than the list's.
  const [shown, setShown] = useState<{ chatId: number; running: boolean; messages: number } | null>(null)
  const pendingDraft = useRef(initialDraft)
  // Only while that chat is the one shown: switching away leaves it to the list.
  const current = shown && shown.chatId === selected ? shown : null

  // The page's chat: open it and select it, or start one if there's none. Or the chat asked for.
  useEffect(() => {
    if (initialChatId) return
    latest.load(context.applicationId ? `/api/chat?applicationId=${context.applicationId}` : "/api/chat")
    // Once per panel opening.
  }, [])

  const { submit: createSubmit } = creator
  const startChat = useCallback(
    (applicationId: number | null) =>
      createSubmit(
        { intent: "new", ...(applicationId ? { applicationId: String(applicationId) } : {}) },
        { method: "post", action: "/api/chat" },
      ),
    [createSubmit],
  )

  const openWithDraft = useCallback(
    (chatId: number) => {
      openChat(chatId)
      if (pendingDraft.current) setDraftFor({ chatId, text: pendingDraft.current })
      pendingDraft.current = undefined
    },
    [openChat],
  )

  const handledLatest = useRef(false)
  useEffect(() => {
    if (!initialChatId || handledLatest.current) return
    handledLatest.current = true
    openWithDraft(initialChatId)
  }, [initialChatId, openWithDraft])
  useEffect(() => {
    if (handledLatest.current || latest.state !== "idle" || !latest.data) return
    handledLatest.current = true
    const chat = latest.data.chat
    if (chat) openWithDraft(chat.id)
    else startChat(context.applicationId)
  }, [latest.state, latest.data, openWithDraft, startChat, context.applicationId])

  const createdId = creator.data?.chat?.id
  useEffect(() => {
    if (createdId && creator.state === "idle") openWithDraft(createdId)
  }, [createdId, creator.state, openWithDraft])

  // Keep the list in step with the open tabs, and follow chats answering in the background.
  const idsKey = ids.join(",")
  const anyRunning = (list.data?.open ?? []).some((c) => c.running) || (current?.running ?? false)
  const shownRunning = current?.running
  useEffect(() => {
    if (list.state !== "idle") return
    const fresh = list.data !== undefined && listed.current === idsKey
    if (fresh && !anyRunning) return
    const t = setTimeout(
      () => {
        listed.current = idsKey
        list.load(`/api/chat?chats=1&ids=${idsKey}`)
      },
      fresh ? TABS_POLL_MS : 0,
    )
    return () => clearTimeout(t)
    // `shownRunning` reloads the list when the shown chat starts or stops answering.
  }, [idsKey, anyRunning, shownRunning, list.state, list.data])

  // Settings come from the list until the user changes them here.
  useEffect(() => {
    if (list.data && settings === null) setSettings(list.data.settings)
  }, [list.data, settings])

  // Tabs whose chats no longer exist (say, their application was deleted) close.
  useEffect(() => {
    if (!list.data || list.state !== "idle") return
    const asked = listed.current ? listed.current.split(",").map(Number) : []
    const found = new Set(list.data.open.map((c) => c.id))
    const missing = asked.filter((id) => !found.has(id))
    if (missing.length) drop(missing)
  }, [list.data, list.state, drop])

  // A chat that stops answering while its tab isn't shown gets a dot, and the page's data reloads.
  const wasRunning = useRef<number[]>([])
  useEffect(() => {
    if (!list.data) return
    const running = list.data.open.filter((c) => c.running).map((c) => c.id)
    const done = wasRunning.current.filter((id) => !running.includes(id))
    wasRunning.current = running
    const background = done.filter((id) => id !== selected)
    if (background.length) {
      setUnread((now) => [...new Set([...now, ...background])])
      revalidate()
    }
  }, [list.data, selected, revalidate])

  useEffect(() => {
    if (typeof selected === "number") setUnread((now) => (now.includes(selected) ? now.filter((id) => id !== selected) : now))
  }, [selected])

  const summaries = new Map((list.data?.open ?? []).map((c) => [c.id, c]))
  const railChats: RailChat[] = ids.map((id) => {
    const chat = summaries.get(id)
    const running = current?.chatId === id ? current.running : (chat?.running ?? false)
    return chat
      ? { ...chat, running }
      : { id, applicationId: null, short: "Chat", label: "Chat", title: "Loading…", running }
  })

  // Tell the header button, which keeps track once the panel closes.
  const runningIds = railChats.filter((c) => c.running).map((c) => c.id)
  const runningKey = runningIds.join(",")
  const hasChat =
    railChats.some((c) => (summaries.get(c.id)?.messageCount ?? 0) > 0) || (current?.messages ?? 0) > 0
  useEffect(() => {
    onActivity(runningKey ? runningKey.split(",").map(Number) : [], hasChat)
  }, [runningKey, hasChat, onActivity])

  const selectedChat = typeof selected === "number" ? summaries.get(selected) : undefined
  useEffect(() => {
    onAbout(selected === SETTINGS_TAB ? "Session settings" : `About: ${selectedChat?.label ?? context.label}`)
  }, [selected, selectedChat?.label, context.label, onAbout])

  /** "+": a new chat about the page, unless an empty one about it is already open. */
  const newChatAbout = (applicationId: number | null) => {
    const empty = ids.find((id) => {
      const chat = summaries.get(id)
      const messages = current?.chatId === id ? current.messages : chat?.messageCount
      return chat && chat.applicationId === applicationId && messages === 0
    })
    if (empty !== undefined) select(empty)
    else startChat(applicationId)
  }

  const saveSettings = (next: Partial<ChatSettings>) => {
    if (!settings) return
    const merged = { ...settings, ...next }
    setSettings(merged)
    const form = new FormData()
    form.set("intent", "settings")
    form.set("ids", idsKey)
    form.set("model", merged.model)
    form.set("shortAnswers", merged.shortAnswers ? "1" : "0")
    form.set("minimalActions", merged.minimalActions ? "1" : "0")
    // An empty value marks the list as sent when nothing is allowed.
    form.append("autoAllow", "")
    for (const tool of merged.autoAllow) form.append("autoAllow", tool)
    settingsSaver.submit(form, { method: "post", action: "/api/chat" })
  }

  const recent = settingsSaver.data?.recent ?? list.data?.recent ?? []

  return (
    <Tabs
      orientation="vertical"
      value={selected}
      onValueChange={(value) => select(value as ChatTab)}
      className="min-h-0 flex-1 gap-0"
    >
      <TabsContent value={selected} className="flex min-h-0 min-w-0 flex-1 flex-col">
        {selected === SETTINGS_TAB ? (
          <ChatSettingsTab
            account={account}
            settings={settings}
            recent={recent}
            openIds={ids}
            saving={settingsSaver.state !== "idle"}
            onChange={saveSettings}
            onOpenChat={openChat}
          />
        ) : (
          <Conversation
            key={selected}
            chatId={selected}
            label={selectedChat?.label ?? context.label}
            initialDraft={draftFor?.chatId === selected ? draftFor.text : undefined}
            defaultShort={settings?.shortAnswers ?? false}
            onState={setShown}
            onNewChat={newChatAbout}
            onClose={() => closeChat(selected)}
          />
        )}
      </TabsContent>
      {/* On the right, after the conversation: the chat tabs, with Settings at the bottom. */}
      <ChatTabRail
        chats={railChats}
        unread={unread}
        creating={creator.state !== "idle"}
        onNewChat={() => newChatAbout(context.applicationId)}
      />
    </Tabs>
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

/**
 * One chat with Claude, as the panel and the inline chat hold it: the latest view of it, polled
 * while Claude answers. When an answer ends, the page's data reloads so anything Claude saved
 * shows up.
 */
function useChatSession() {
  const fetcher = useFetcher<ChatView>()
  const { load, submit } = fetcher
  const { revalidate } = useRevalidator()
  const wasRunning = useRef(false)

  const view = fetcher.data
  const chatId = view?.chat?.id ?? null
  const running = view?.running ?? false
  const sending = fetcher.state === "submitting"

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

  const post = useCallback(
    (fields: Record<string, string>) => submit(fields, { method: "post", action: "/api/chat" }),
    [submit],
  )
  /** Sends a message with files attached (multipart, so the files go too). */
  const postFiles = useCallback(
    (fields: Record<string, string>, files: File[]) =>
      submit(sendForm(fields, files), { method: "post", action: "/api/chat", encType: "multipart/form-data" }),
    [submit],
  )

  return { fetcher, view, chatId, running, sending, post, postFiles }
}

/** A chat as plain text, for copying. */
function transcript(messages: ChatView["messages"]): string {
  return messages
    .filter((m) => m.text.trim())
    .map((m) => `${m.role === "user" ? "You" : "Claude"}: ${m.text.trim()}`)
    .join("\n\n")
}

/**
 * One chat in the panel: its messages, Claude's requests to change things, a box to reply, and
 * a hint to start a new chat when this one gets long (ChatNudge). `onState` tells the panel
 * whether Claude is answering and how many messages there are, fresher than its list.
 */
function Conversation({
  chatId,
  label,
  initialDraft,
  defaultShort,
  onState,
  onNewChat,
  onClose,
}: {
  chatId: number
  /** Whether replies are short unless the chat's menu says otherwise (Settings → Short answers). */
  defaultShort: boolean
  /** What the chat is about: "Your resume" or the application. */
  label: string
  /** A message to start with in the box, unsent. */
  initialDraft?: string
  onState: (state: { chatId: number; running: boolean; messages: number }) => void
  /** A new chat about the same thing. */
  onNewChat: (applicationId: number | null) => void
  /** Closes the tab; the chat stays. */
  onClose: () => void
}) {
  const { fetcher, view, running, sending, post, postFiles } = useChatSession()
  const { load } = fetcher
  const floatingIds = useFloatingChatIds()
  const [draft, setDraft] = useState(initialDraft ?? "")
  const attachments = useChatAttachments()
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    load(`/api/chat?chat=${chatId}`)
  }, [chatId, load])

  // The chat was deleted since its tab opened: close the tab.
  const gone = view?.gone ?? false
  useEffect(() => {
    if (gone) onClose()
  }, [gone, onClose])

  const messages = view?.messages ?? []
  const applicationId = view?.chat?.applicationId ?? null
  const context: ChatContext = { applicationId, label }

  useEffect(() => {
    if (view?.chat?.id === chatId) onState({ chatId, running, messages: messages.length })
  }, [chatId, view?.chat?.id, running, messages.length, onState])

  // Keep the newest message in view.
  const last = view?.messages.at(-1)
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [view?.messages.length, last?.text, view?.permissions.length])

  const send = () => {
    const message = draft.trim()
    const files = attachments.files
    if ((!message && files.length === 0) || running || sending) return
    const fields = { intent: "send", message, chatId: String(chatId) }
    if (files.length > 0) postFiles(fields, files)
    else post(fields)
    setDraft("")
    attachments.clear()
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" {...attachments.dropProps}>
      <DropOverlay show={attachments.dragging} />
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2 text-xs text-muted-foreground">
        <span className="truncate">{label}</span>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="xs"
            disabled={running || sending || messages.length === 0}
            onClick={() => onNewChat(applicationId)}
          >
            <IconPlus />
            New chat
          </Button>
          <ChatActionsMenu
            replyLength={view?.chat?.replyLength ?? "default"}
            defaultShort={defaultShort}
            running={running || sending}
            hasMessages={messages.length > 0}
            onReplyLength={(length) => post({ intent: "reply-length", chatId: String(chatId), length })}
            floating={floatingIds.has(chatId)}
            onFloat={() => floatAgentChat(chatId)}
            onCopy={() => void navigator.clipboard?.writeText(transcript(messages))}
            onClear={() => post({ intent: "clear", chatId: String(chatId) })}
            onClose={onClose}
          />
        </div>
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
        <ChatNudge
          chatId={chatId}
          messageCount={messages.length}
          lastMessageAt={last?.createdAt ?? null}
          hidden={running || sending}
          onNewChat={() => onNewChat(applicationId)}
        />
        {view?.error && <p className="text-xs text-destructive">{view.error}</p>}
        <AttachmentChips attachments={attachments} disabled={sending} />
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={running ? "AI is answering…" : "Ask AI about your resume…"}
          aria-label="Message"
          className="max-h-48"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <AttachButton attachments={attachments} disabled={sending} className="-ms-1" />
            <p className="text-xs text-muted-foreground">Enter to send, Shift+Enter for a new line</p>
          </div>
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
            <Button type="submit" size="sm" disabled={(!draft.trim() && attachments.files.length === 0) || sending}>
              {sending ? <IconLoader2 className="animate-spin" /> : <IconSend2 />}
              Send
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}

/** The gap a moved chat window keeps from the edges of the browser window, as the positioner's. */
const EDGE = 16
/** The floating chat's width before it's resized (26rem), and the app header's height it opens under. */
const FLOATING_WIDTH = 416
const HEADER_HEIGHT = 64
/** How far an arrow key moves it. */
const KEY_STEP = 24

/**
 * Lets the user move a popup by dragging `handle` (or with the arrow keys while the handle has
 * focus). The move is an offset from where the positioner put it, in the CSS `translate`
 * property, which leaves the positioner's `transform` and the open animation alone. It's
 * clamped so the whole popup stays in the window, and clamped again whenever the page scrolls,
 * the window resizes or the popup grows, since those move it too.
 */
function useMovable(popupRef: React.RefObject<HTMLElement | null>, open: boolean) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const drag = useRef<{ pointer: number; x: number; y: number; from: { x: number; y: number } } | null>(null)

  /** `next`, moved back by however much of the popup it would push out of the window. */
  const clamp = useCallback(
    (next: { x: number; y: number }, current: { x: number; y: number }) => {
      const popup = popupRef.current
      if (!popup) return next
      const rect = popup.getBoundingClientRect()
      // Where the popup would be with no offset, then with `next`.
      const left = rect.left - current.x + next.x
      const top = rect.top - current.y + next.y
      const fit = (start: number, size: number, room: number) =>
        Math.min(Math.max(start, EDGE), Math.max(EDGE, room - EDGE - size)) - start
      return {
        x: next.x + fit(left, rect.width, window.innerWidth),
        y: next.y + fit(top, rect.height, window.innerHeight),
      }
    },
    [popupRef],
  )

  // Keep it in the window when something else moves it.
  useEffect(() => {
    if (!open) return
    let frame = 0
    const recheck = () => {
      cancelAnimationFrame(frame)
      // After the positioner has caught up with the scroll or resize.
      frame = requestAnimationFrame(() =>
        setOffset((now) => {
          const next = clamp(now, now)
          return next.x === now.x && next.y === now.y ? now : next
        }),
      )
    }
    window.addEventListener("scroll", recheck, { capture: true, passive: true })
    window.addEventListener("resize", recheck)
    const observer = new ResizeObserver(recheck)
    if (popupRef.current) observer.observe(popupRef.current)
    recheck()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", recheck, { capture: true })
      window.removeEventListener("resize", recheck)
      observer.disconnect()
    }
  }, [open, clamp, popupRef])

  const handleProps = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const target = e.target as HTMLElement
      // Its buttons stay buttons. And only presses on the handle itself: React bubbles events from
      // portals (the header's settings menu) up to it, and capturing those would swallow their clicks.
      if (e.button !== 0 || !e.currentTarget.contains(target) || target.closest("button:not([data-move-handle])")) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, from: offset }
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d || d.pointer !== e.pointerId) return
      setOffset((now) => clamp({ x: d.from.x + e.clientX - d.x, y: d.from.y + e.clientY - d.y }, now))
    },
    onPointerUp: () => {
      drag.current = null
    },
    onPointerCancel: () => {
      drag.current = null
    },
  }

  const onMoveKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!step) return
    e.preventDefault()
    setOffset((now) => clamp({ x: now.x + step[0] * KEY_STEP, y: now.y + step[1] * KEY_STEP }, now))
  }

  return { style: { translate: `${offset.x}px ${offset.y}px` }, handleProps, onMoveKey }
}

/**
 * A small chat window, not the side panel. It opens from a button (the Resume page's "Fix with
 * Claude"), or from the panel's chat menu ("Open as floating chat", with no `trigger`: it opens
 * under the app's header, at the end of the window). `trigger` is that button: the window opens next to it, below or above
 * wherever there's room, and always fits in the window (it shifts and flips to stay in view, and
 * stays on screen when the button scrolls away). It doesn't block the page, and clicking the page
 * leaves it open, so the user can watch the resume change while Claude works; the button, ✕ or
 * Escape close it. Dragging its header moves it (useMovable), still kept in the window; dragging its
 * edges away from the button, or the grip in that corner, resizes it (useResizable). Reopened, it
 * shows the same conversation.
 * It shows `chatId`'s chat, or else opens with `message` typed in the box, unsent; sending it starts
 * a new chat about the resume, which goes on from there: Claude's answers, its requests to change
 * things, and a box to reply. The settings button at the start of the header opens the chat's menu
 * (ChatActionsMenu): switch to another recent chat or start a new one here, reply length, open in
 * the side panel, copy, clear. While open,
 * its chat is listed as floating (floating-chats), so the panel's menu goes to this window instead
 * of opening another. Without a Claude sign-in it points to the panel, which signs in.
 */
export function FloatingAgentChat({
  message = "",
  chatId: initialChatId,
  title = "Chat with AI",
  trigger,
  side = "bottom",
  align = "start",
  open,
  onOpenChange,
}: {
  message?: string
  /** An existing chat to show. */
  chatId?: number
  title?: string
  /** The button that opens and closes it, as an element to render the trigger as. Without one it opens under the header. */
  trigger?: React.ReactElement
  /** Where it opens next to its button: below and lined up with its start (the default), or above and end-aligned (the corner button). */
  side?: "top" | "bottom"
  align?: "start" | "end"
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const login = useFetcher<ClaudeLoginView>({ key: "claude-login" })
  const { load: loadLogin } = login

  useEffect(() => {
    if (open) loadLogin("/api/claude/login")
  }, [open, loadLogin])

  const popupRef = useRef<HTMLDivElement>(null)
  const move = useMovable(popupRef, open)
  const resize = useResizable(popupRef)
  const close = () => onOpenChange(false)
  // The chat it shows, once there is one: the one it was given, the one sending started, or one picked from its menu.
  const [chatId, setChatId] = useState<number | null>(initialChatId ?? null)
  // What the conversation starts from; a new key when the menu switches chats or starts a new one.
  const [shown, setShown] = useState<{ key: string; chatId?: number; message: string }>({
    key: "initial",
    chatId: initialChatId,
    message,
  })
  const switchTo = (next: number) => {
    // Already in another floating window: go there instead of showing it twice.
    if (next === chatId || focusFloatingChat(next)) return
    setChatId(next)
    setShown({ key: `chat-${next}`, chatId: next, message: "" })
  }
  const startNew = () => {
    setChatId(null)
    setShown({ key: `new-${Date.now()}`, message: "" })
  }
  const toPanel = (draft?: string) => {
    close()
    openAgentChat(draft, chatId ?? undefined)
  }

  // Brings it to the user: into the reply box, with a ring so it's easy to spot.
  const [flash, setFlash] = useState(0)
  const focus = useCallback(() => {
    popupRef.current?.querySelector("textarea")?.focus()
    setFlash((n) => n + 1)
  }, [])
  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(0), 1200)
    return () => clearTimeout(t)
  }, [flash])
  useRegisterFloatingChat(chatId, open, focus)

  // Without a button, under the header at the end of the window, where it was when it opened.
  const [corner] = useState(() => ({
    getBoundingClientRect: () => {
      const width = Math.min(FLOATING_WIDTH, window.innerWidth - 2 * EDGE)
      const x = window.innerWidth - EDGE - width
      return DOMRect.fromRect({ x, y: HEADER_HEIGHT, width: 0, height: 0 })
    },
  }))

  /**
   * The header, which is the handle: drag it to move the window, or focus it and use the arrow
   * keys. `menu` is the chat's settings menu, where the grip used to be.
   */
  const header = (menu?: React.ReactNode) => (
    <header
      {...move.handleProps}
      role="group"
      tabIndex={0}
      aria-label="Chat window: drag or use the arrow keys to move it"
      // Only on the header itself: arrow keys in its buttons and menu stay theirs.
      onKeyDown={(e) => {
        if (e.target === e.currentTarget) move.onMoveKey(e)
      }}
      // Above its button and lined up on its end edge, the resize grip takes the top-start corner: leave it room.
      className="flex shrink-0 cursor-grab touch-none items-center gap-2 border-b py-2 ps-2 pe-2 outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset active:cursor-grabbing group-data-[side=top]/chat:group-data-[align=end]/chat:ps-6"
    >
      {menu ?? <IconMessageChatbot className="ms-1.5 size-4 shrink-0 text-primary" aria-hidden />}
      <PopoverPrimitive.Title className="min-w-0 flex-1 truncate font-medium">{title}</PopoverPrimitive.Title>
      <Button variant="ghost" size="icon-sm" aria-label="Close" title="Close" onClick={close}>
        <IconX />
      </Button>
    </header>
  )

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next, details) => {
        // Working on the page doesn't close it: only its button, ✕ and Escape do.
        if (!next && (details.reason === "outside-press" || details.reason === "focus-out")) return
        onOpenChange(next)
      }}
    >
      {trigger && <PopoverPrimitive.Trigger render={trigger} />}
      {/* Kept while closed, so reopening it comes back to the same conversation. */}
      <PopoverPrimitive.Portal keepMounted>
        <PopoverPrimitive.Positioner
          className="isolate z-50 outline-none"
          side={trigger ? side : "bottom"}
          align={trigger ? align : "start"}
          anchor={trigger ? undefined : corner}
          positionMethod={trigger ? undefined : "fixed"}
          sideOffset={8}
          collisionPadding={16}
          sticky
        >
          <PopoverPrimitive.Popup
            ref={popupRef}
            // Into the reply box, where the message waits to be sent.
            initialFocus={() => popupRef.current?.querySelector("textarea") ?? true}
            aria-label={title}
            style={{ ...move.style, ...resize.style }}
            className={cn(
              flash > 0 && "ring-4 ring-primary/40",
              "group/chat relative flex w-[min(26rem,calc(100vw-2rem))] origin-(--transform-origin) flex-col overflow-hidden outline-none",
              // Never taller than the room the positioner leaves on its side, so all of it stays in view.
              "max-h-[min(38rem,var(--available-height))] rounded-2xl border bg-background text-sm text-foreground shadow-2xl",
              "transition-shadow duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            )}
          >
            {!login.data ? (
              <>
                {header()}
                <div className="flex items-center justify-center p-6 text-muted-foreground">
                  <IconLoader2 className="animate-spin" aria-label="Loading" />
                </div>
              </>
            ) : !login.data.auth?.loggedIn ? (
              <>
                {header()}
                <div className="flex min-h-0 flex-col items-start gap-3 overflow-y-auto p-4">
                  <p className="flex gap-2">
                    <IconLogin2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    Claude Code on this computer isn't signed in. Sign in from the chat panel, then try again.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => toPanel(message)}>
                    <IconMessageChatbot />
                    Open the chat panel
                  </Button>
                </div>
              </>
            ) : (
              <FloatingConversation
                key={shown.key}
                message={shown.message}
                chatId={shown.chatId}
                onChatId={setChatId}
                header={header}
                onSwitch={switchTo}
                onNewChat={startNew}
                onOpenInPanel={() => toPanel()}
              />
            )}
            <ResizeHandles handleProps={resize.handleProps} />
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/**
 * The floating chat's resize handles, on the edges away from its button: thin strips along the far
 * edge (bottom, or top when it opens above) and the end edge, and a grip in the corner between.
 * Placed by the popup's `data-side`, through its `group/chat` class.
 */
function ResizeHandles({ handleProps }: { handleProps: ReturnType<typeof useResizable>["handleProps"] }) {
  const far = "bottom-0 group-data-[side=top]/chat:top-0 group-data-[side=top]/chat:bottom-auto"
  return (
    <>
      <div
        {...handleProps("y")}
        aria-hidden
        className={cn("absolute inset-x-4 z-10 h-1.5 cursor-ns-resize touch-none", far)}
      />
      <div
        {...handleProps("x")}
        aria-hidden
        className="absolute inset-y-4 end-0 z-10 w-1.5 cursor-ew-resize touch-none group-data-[align=end]/chat:start-0 group-data-[align=end]/chat:end-auto"
      />
      {/* Clear of the rounded corner, and of the close button when it's the top corner. */}
      <button
        type="button"
        {...handleProps("both")}
        aria-label="Resize the chat (arrow keys, double-click to reset)"
        title="Drag to resize, double-click to reset"
        className={cn(
          "absolute end-0.5 z-20 flex size-4 touch-none items-center justify-center rounded-sm text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
          "bottom-0.5 cursor-nwse-resize rtl:cursor-nesw-resize",
          "group-data-[side=top]/chat:top-0.5 group-data-[side=top]/chat:bottom-auto group-data-[side=top]/chat:cursor-nesw-resize group-data-[side=top]/chat:rtl:cursor-nwse-resize",
          // Lined up on its end edge (the corner button's mini chat): the free corner is on the start side.
          "group-data-[align=end]/chat:start-0.5 group-data-[align=end]/chat:end-auto group-data-[align=end]/chat:cursor-nesw-resize",
          "group-data-[side=top]/chat:group-data-[align=end]/chat:cursor-nwse-resize",
        )}
      >
        <svg
          viewBox="0 0 10 10"
          className="size-2.5 rtl:-scale-x-100 group-data-[side=top]/chat:-scale-y-100 group-data-[align=end]/chat:-scale-x-100"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M8 2 2 8M8 5.5 5.5 8" />
        </svg>
      </button>
    </>
  )
}

function FloatingConversation({
  message,
  chatId: existing,
  onChatId,
  header,
  onSwitch,
  onNewChat,
  onOpenInPanel,
}: {
  message: string
  /** An existing chat to show and go on with. */
  chatId?: number
  /** Tells the window which chat it shows, once it has one. */
  onChatId: (chatId: number) => void
  /** The window's header, given the settings menu to show in it. */
  header: (menu: React.ReactNode) => React.ReactNode
  /** Shows another chat in this window. */
  onSwitch: (chatId: number) => void
  /** Starts over with a new chat in this window. */
  onNewChat: () => void
  onOpenInPanel: () => void
}) {
  const session = useChatSession()
  // The recent chats and the chat settings, loaded when the menu opens.
  const chats = useFetcher<ChatTabsView>()
  const { load: loadChats } = chats
  const { fetcher, view, running, sending, post, postFiles } = session
  const attachments = useChatAttachments()
  // A deleted chat isn't gone on with: the first message starts a new one.
  const chatId = session.chatId ?? (view?.gone ? null : existing) ?? null
  const { load } = fetcher
  // The message the button stands for, typed in for the user to send or change.
  const [draft, setDraft] = useState(message)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (existing) load(`/api/chat?chat=${existing}`)
  }, [existing, load])

  useEffect(() => {
    if (chatId) onChatId(chatId)
  }, [chatId, onChatId])

  const last = view?.messages.at(-1)
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [view?.messages.length, last?.text, view?.permissions.length])

  const send = () => {
    const text = draft.trim()
    const files = attachments.files
    if ((!text && files.length === 0) || running || sending) return
    // The first message starts a new chat about the resume; the rest go on in it.
    const fields = { intent: "send", message: text, ...(chatId ? { chatId: String(chatId) } : {}) }
    if (files.length > 0) postFiles(fields, files)
    else post(fields)
    setDraft("")
    attachments.clear()
  }

  const messages = view?.messages ?? []

  const menu = (
    <ChatActionsMenu
      trigger={{ icon: <IconSettings />, label: "Chat settings", size: "icon-sm" }}
      replyLength={view?.chat?.replyLength ?? "default"}
      defaultShort={chats.data?.settings.shortAnswers ?? false}
      running={running || sending}
      hasMessages={messages.length > 0}
      onReplyLength={chatId ? (length) => post({ intent: "reply-length", chatId: String(chatId), length }) : undefined}
      switcher={{
        chats: chats.data?.recent,
        currentId: chatId,
        onSwitch,
        onNewChat,
      }}
      onOpenInPanel={onOpenInPanel}
      onCopy={() => void navigator.clipboard?.writeText(transcript(messages))}
      onClear={() => chatId && post({ intent: "clear", chatId: String(chatId) })}
      onOpenChange={(open) => {
        if (open) loadChats("/api/chat?chats=1&ids=")
      }}
    />
  )

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" {...attachments.dropProps}>
      <DropOverlay show={attachments.dragging} />
      {header(menu)}
      <div ref={listRef} className="flex min-h-24 flex-1 flex-col gap-3 overflow-y-auto p-3" aria-live="polite">
        {existing && !view ? (
          <div className="flex flex-1 items-center justify-center text-muted-foreground">
            <IconLoader2 className="animate-spin" aria-label="Loading" />
          </div>
        ) : messages.length === 0 ? (
          <p className="mt-auto text-muted-foreground">
            {sending
              ? "Starting the chat…"
              : message
                ? "Send the message below as it is, or change it first. The AI can read your resume; before it changes anything, it asks you here."
                : "Ask AI anything. It can read your Anvil data; before it changes anything, it asks you here."}
          </p>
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
        className="flex shrink-0 flex-col gap-1.5 border-t p-2"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        {view?.error && <p className="px-1 text-xs text-destructive">{view.error}</p>}
        <div className="px-1 empty:hidden">
          <AttachmentChips attachments={attachments} disabled={sending} />
        </div>
        <div className="flex items-end gap-2">
          <AttachButton attachments={attachments} disabled={sending} className="mb-1" />
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
            }}
            placeholder={running ? "Claude is answering…" : "Reply to Claude…"}
            aria-label="Message"
            rows={1}
            className="max-h-32 min-h-9 flex-1 resize-none"
          />
          {running ? (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Stop"
              title="Stop"
              onClick={() => post({ intent: "stop", chatId: String(chatId) })}
            >
              <IconPlayerStopFilled />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              aria-label="Send"
              title="Send"
              disabled={(!draft.trim() && attachments.files.length === 0) || sending}
            >
              {sending ? <IconLoader2 className="animate-spin" /> : <IconSend2 />}
            </Button>
          )}
        </div>
        <p className="px-1 text-xs text-muted-foreground">Enter to send, Shift+Enter for a new line</p>
      </form>
    </div>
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
        Ask AI anything about {context.applicationId === null ? "your resume" : "this application"}. It can read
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
