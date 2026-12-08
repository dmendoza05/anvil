import { useId } from "react"
import { IconLoader2, IconMessageCircle } from "@tabler/icons-react"

import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import { Switch } from "~/components/ui/switch"
import {
  CHAT_MODEL_LABELS,
  CHAT_MODELS,
  CHAT_WRITE_TOOL_LABELS,
  CHAT_WRITE_TOOLS,
  isChatModel,
  type ChatSettings,
} from "~/lib/chat-settings"
import type { ChatSummaryView } from "~/routes/api/chat/route"

/** "2h ago", "3d ago": how long since a chat was last used. */
function ago(iso: string | null): string {
  if (!iso) return ""
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 className="font-medium">{title}</h3>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-3">
      <Label htmlFor={id} className="flex flex-col items-start gap-0.5 font-normal">
        <span>{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

const TIPS = [
  "Start a new chat when the topic changes, and keep follow-ups in the same chat.",
  "Long chats cost more per message: each message sends the whole chat again.",
  "Coming back after a few minutes' break reads the whole chat again at full cost. For something new, a new chat is cheaper.",
  "Ask for several changes in one message rather than one at a time.",
  "Open tabs cost nothing until you send a message.",
  "Use a smaller model for quick edits, and Opus for hard ones.",
]

/**
 * The chat panel's first tab: how chats run (model, replies, what Claude may
 * do without asking), the account, recent chats to open again, and tips to
 * use fewer tokens. Changes save right away and apply from the next message.
 */
export function ChatSettingsTab({
  account,
  settings,
  recent,
  openIds,
  saving,
  onChange,
  onOpenChat,
}: {
  account: { email?: string | null; plan?: string | null }
  settings: ChatSettings | null
  recent: ChatSummaryView[]
  openIds: number[]
  saving: boolean
  onChange: (next: Partial<ChatSettings>) => void
  onOpenChat: (id: number) => void
}) {
  const modelId = useId()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
      <p className="text-xs text-muted-foreground">
        Signed in{account.email ? ` as ${account.email}` : ""}
        {account.plan ? ` · ${account.plan}` : ""}
        {saving && <IconLoader2 className="ms-2 inline size-3 animate-spin" aria-label="Saving" />}
      </p>

      {!settings ? (
        <div className="flex justify-center py-6 text-muted-foreground">
          <IconLoader2 className="animate-spin" aria-label="Loading" />
        </div>
      ) : (
        <>
          <Section title="Model" description="For every chat, from its next message on.">
            <RadioGroup
              aria-labelledby={modelId}
              value={settings.model}
              onValueChange={(value) => isChatModel(value) && onChange({ model: value })}
              className="gap-2"
            >
              <span id={modelId} className="sr-only">
                Model
              </span>
              {CHAT_MODELS.map((model) => (
                <Label key={model} className="flex items-start gap-2 font-normal">
                  <RadioGroupItem value={model} className="mt-0.5" />
                  <span className="flex flex-col gap-0.5">
                    <span>{CHAT_MODEL_LABELS[model].label}</span>
                    <span className="text-xs text-muted-foreground">{CHAT_MODEL_LABELS[model].hint}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </Section>

          <Section title="Replies">
            <SwitchRow
              label="Short answers"
              hint="A few sentences, without repeating what you can already see."
              checked={settings.shortAnswers}
              onChange={(shortAnswers) => onChange({ shortAnswers })}
            />
            <SwitchRow
              label="Brief replies when you ask for an action"
              hint="Claude does it, then says what changed in a sentence or two."
              checked={settings.minimalActions}
              onChange={(minimalActions) => onChange({ minimalActions })}
            />
          </Section>

          <Section
            title="Permissions"
            description="Claude reads your Anvil data without asking. Before it changes anything, it asks in the chat, unless you let it do that here. This applies to every chat."
          >
            {CHAT_WRITE_TOOLS.map((tool) => (
              <SwitchRow
                key={tool}
                label={CHAT_WRITE_TOOL_LABELS[tool]}
                checked={settings.autoAllow.includes(tool)}
                onChange={(on) =>
                  onChange({
                    autoAllow: on ? [...settings.autoAllow, tool] : settings.autoAllow.filter((t) => t !== tool),
                  })
                }
              />
            ))}
          </Section>
        </>
      )}

      <Section title="Recent chats" description="Closing a tab keeps the chat. Open it again from here.">
        {recent.length === 0 ? (
          <p className="text-xs text-muted-foreground">No chats yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {recent.map((chat) => (
              <li key={chat.id}>
                <button
                  type="button"
                  onClick={() => onOpenChat(chat.id)}
                  className="flex w-full items-start gap-2 rounded-lg p-2 text-start outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <IconMessageCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate">{chat.title}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {chat.label} · {chat.messageCount} messages · {ago(chat.lastMessageAt)}
                      {openIds.includes(chat.id) ? " · open" : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Saving tokens" description="Claude uses tokens only when you send a message. A few habits keep it low:">
        <ul className="flex list-disc flex-col gap-1.5 ps-5 text-muted-foreground">
          {TIPS.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
