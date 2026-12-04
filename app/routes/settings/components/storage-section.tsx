import { useEffect, useState } from "react"
import { useFetcher, useRevalidator } from "react-router"
import { IconDatabaseExport, IconLoader2, IconRestore, IconTrash, IconWand } from "@tabler/icons-react"

import { ConfirmRemove } from "~/components/item-menu"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { PinnedAlertDialogContent, PinnedDialogBody, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { AGENTS_OFF_COOKIE } from "~/lib/agent-settings"
import { PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import type { StorageStats } from "~/lib/db/storage.server"
import { formatBytes } from "~/lib/format-bytes"
import { LANGUAGE_INFO, useT } from "~/lib/i18n"
import { loadPreferences, type Preferences } from "~/lib/preferences"
import { applyTheme } from "~/lib/theme"
import type { SettingsAction } from "../route"
import { ActionMessage, SettingsCard, SettingsSection } from "./settings-card"
import { SETTINGS_IDS } from "./settings-nav"

type Storage = Omit<StorageStats, "path"> & { path: string | null }

/** The database: its size and contents, backups, compacting, bulk deletes; and what this browser remembers. */
export function StorageSection({ local, storage }: { local: boolean; storage: Storage }) {
  const t = useT()
  const fetcher = useFetcher<SettingsAction>()

  return (
    <SettingsSection id={SETTINGS_IDS.storage} title={t("storage.title")} description={t("storage.description")}>
      <DatabaseCard storage={storage} local={local} fetcher={fetcher} />
      <CleanupCard storage={storage} fetcher={fetcher} />
      <BrowserCard />
      <DeleteEverythingCard fetcher={fetcher} />
    </SettingsSection>
  )
}

type Fetcher = ReturnType<typeof useFetcher<SettingsAction>>

function pendingIntent(fetcher: Fetcher) {
  return fetcher.state !== "idle" ? fetcher.formData?.get("intent") : null
}

function DatabaseCard({ storage, local, fetcher }: { storage: Storage; local: boolean; fetcher: Fetcher }) {
  const t = useT()
  const { counts } = storage
  const rows: [string, string | number][] = [
    [t("database.profile"), storage.hasProfile ? t("database.profileSet") : t("database.profileNotYet")],
    [t("database.applications"), counts.applications],
    [t("database.archivedApplications"), counts.archivedApplications],
    [t("database.tailoredResumes"), counts.tailoredResumes],
    [t("database.coverLetters"), counts.coverLetters],
    [t("database.skillNotes"), counts.skillNotes],
    [t("database.chats"), t("database.chatsValue", { chats: counts.chats, count: counts.chatMessages })],
  ]

  return (
    <SettingsCard
      id={SETTINGS_IDS.database}
      title={t("database.title")}
      description={
        local && storage.path ? (
          <span className="break-all font-mono text-xs">{storage.path}</span>
        ) : (
          t("database.storedRemotely")
        )
      }
      aside={
        <span className="text-sm tabular-nums text-muted-foreground">
          {formatBytes(storage.databaseBytes + storage.walBytes)}
        </span>
      }
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<a href="/settings/backup" download />}
        >
          <IconDatabaseExport />
          {t("database.download")}
        </Button>
        <fetcher.Form method="post">
          <Button type="submit" variant="outline" size="sm" name="intent" value="compact" disabled={fetcher.state !== "idle"}>
            {pendingIntent(fetcher) === "compact" ? <IconLoader2 className="animate-spin" /> : <IconWand />}
            {t("database.compact")}
          </Button>
        </fetcher.Form>
      </div>
      <p className="text-xs text-muted-foreground">
        {t.rich("database.note", {
          code: (text) => <code className="font-mono">{text}</code>,
          path: (text) => <code className="font-mono">{text}</code>,
          wal: storage.walBytes > 0 ? ` (${formatBytes(storage.walBytes)})` : "",
        })}
      </p>
      <ActionMessage result={fetcher.data} intents={["compact"]} />
    </SettingsCard>
  )
}

type Cleanup = {
  intent: string
  title: string
  description: string
  button: string
  disabled: boolean
  confirm: { title: string; description: string }
}

function CleanupCard({ storage, fetcher }: { storage: Storage; fetcher: Fetcher }) {
  const t = useT()
  const [confirming, setConfirming] = useState<Cleanup | null>(null)
  const { counts } = storage
  const items: Cleanup[] = [
    {
      intent: "delete-chats",
      title: t("cleanup.chatsTitle"),
      description: t("cleanup.chatsDescription", {
        chats: t("cleanup.chatCount", { count: counts.chats }),
        messages: t("cleanup.messageCount", { count: counts.chatMessages }),
      }),
      button: t("cleanup.chatsButton"),
      disabled: counts.chats === 0,
      confirm: { title: t("cleanup.chatsConfirmTitle"), description: t("cleanup.chatsConfirm") },
    },
    {
      intent: "delete-archived",
      title: t("cleanup.archivedTitle"),
      description: t("cleanup.archivedDescription", { count: counts.archivedApplications }),
      button: t("cleanup.archivedButton"),
      disabled: counts.archivedApplications === 0,
      confirm: {
        title: t("cleanup.archivedConfirmTitle", { count: counts.archivedApplications }),
        description: t("cleanup.archivedConfirm"),
      },
    },
    {
      intent: "discard-import",
      title: t("cleanup.importTitle"),
      description: storage.hasPendingImport ? t("cleanup.importPending") : t("cleanup.importNone"),
      button: t("cleanup.importButton"),
      disabled: !storage.hasPendingImport,
      confirm: { title: t("cleanup.importConfirmTitle"), description: t("cleanup.importConfirm") },
    },
  ]
  const pending = pendingIntent(fetcher)

  return (
    <SettingsCard id={SETTINGS_IDS.cleanup} title={t("cleanup.title")} description={t("cleanup.description")}>
      <ul className="flex flex-col divide-y">
        {items.map((item) => (
          <li key={item.intent} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{item.title}</p>
              <p className="text-sm text-muted-foreground">{item.description}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={item.disabled || fetcher.state !== "idle"}
              onClick={() => setConfirming(item)}
            >
              {pending === item.intent ? <IconLoader2 className="animate-spin" /> : <IconTrash />}
              {item.button}
            </Button>
          </li>
        ))}
      </ul>
      <ActionMessage result={fetcher.data} intents={items.map((i) => i.intent)} />
      <ConfirmRemove
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={confirming?.confirm.title ?? ""}
        description={confirming?.confirm.description ?? ""}
        confirmText={confirming?.button ?? t("common.delete")}
        onConfirm={() => confirming && fetcher.submit({ intent: confirming.intent }, { method: "post" })}
      />
    </SettingsCard>
  )
}

/** What this browser remembers (localStorage and cookies), and a button to forget it. */
function BrowserCard() {
  const t = useT()
  const { revalidate } = useRevalidator()
  // localStorage only exists in the browser: read it after hydrating.
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [done, setDone] = useState(false)
  useEffect(() => setPrefs(loadPreferences()), [])

  const remembered = prefs
    ? [
        prefs.theme === "light" && t("browser.themeLight"),
        prefs.theme === "dark" && t("browser.themeDark"),
        prefs.agent &&
          t("browser.agent", { name: prefs.agent === "claude" ? "Claude Code" : PROVIDERS[prefs.agent].name }),
        ...Object.entries(prefs.models).map(([id, model]) =>
          t("browser.model", { name: PROVIDERS[id as ProviderId].name, model: model ?? "" }),
        ),
        prefs.skipClaudeConfirm.length > 0 &&
          t("browser.hiddenConfirmations", { count: prefs.skipClaudeConfirm.length }),
        prefs.skipClaudeInstall && t("browser.skippedInstall"),
      ].filter((x): x is string => Boolean(x))
    : []

  const reset = () => {
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith("anvil:")) localStorage.removeItem(key)
    } catch {
      // Storage unavailable: nothing was saved there.
    }
    document.cookie = `${AGENTS_OFF_COOKIE}=; path=/; max-age=0; SameSite=Lax`
    applyTheme("system")
    setPrefs(loadPreferences())
    setDone(true)
    revalidate()
  }

  return (
    <SettingsCard
      id={SETTINGS_IDS.browser}
      title={t("browser.title")}
      description={
        prefs && !prefs.available
          ? t("browser.unavailable")
          : remembered.length > 0
            ? t("browser.remembers", { list: new Intl.ListFormat(LANGUAGE_INFO[t.language].tag).format(remembered) })
            : t("browser.nothing")
      }
      aside={
        <Button type="button" variant="outline" size="sm" disabled={!prefs?.available} onClick={reset}>
          <IconRestore />
          {t("browser.reset")}
        </Button>
      }
    >
      <p className="text-xs text-muted-foreground">
        {t("browser.note")}
      </p>
      {done && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("browser.done")}
        </p>
      )}
    </SettingsCard>
  )
}

function DeleteEverythingCard({ fetcher }: { fetcher: Fetcher }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState("")

  return (
    <SettingsCard
      id={SETTINGS_IDS.deleteAll}
      tone="danger"
      title={t("deleteAll.title")}
      description={t("deleteAll.description")}
      aside={
        <Button type="button" variant="destructive" size="sm" disabled={fetcher.state !== "idle"} onClick={() => setOpen(true)}>
          {pendingIntent(fetcher) === "delete-everything" ? <IconLoader2 className="animate-spin" /> : <IconTrash />}
          {t("deleteAll.button")}
        </Button>
      }
    >
      <ActionMessage result={fetcher.data} intents={["delete-everything"]} />
      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setTyped("")
        }}
      >
        <PinnedAlertDialogContent>
          <PinnedDialogHeader>
            <AlertDialogTitle>{t("deleteAll.confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteAll.confirm")}</AlertDialogDescription>
          </PinnedDialogHeader>
          <PinnedDialogBody>
            <form
              id="delete-everything"
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (typed !== "DELETE") return
                fetcher.submit({ intent: "delete-everything", confirm: typed }, { method: "post" })
                setOpen(false)
                setTyped("")
              }}
            >
              <Label htmlFor="delete-confirm">
                {t.rich("deleteAll.typeToConfirm", {
                  b: (text) => <span className="font-mono font-semibold">{text}</span>,
                })}
              </Label>
              <Input
                id="delete-confirm"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </form>
          </PinnedDialogBody>
          <PinnedDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <Button type="submit" form="delete-everything" variant="destructive" disabled={typed !== "DELETE"}>
              {t("deleteAll.button")}
            </Button>
          </PinnedDialogFooter>
        </PinnedAlertDialogContent>
      </AlertDialog>
    </SettingsCard>
  )
}
