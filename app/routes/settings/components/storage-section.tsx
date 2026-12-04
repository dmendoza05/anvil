import { useEffect, useState } from "react"
import { useFetcher, useRevalidator } from "react-router"
import { IconDatabaseExport, IconLoader2, IconRestore, IconTrash, IconWand } from "@tabler/icons-react"

import { ConfirmRemove } from "~/components/item-menu"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { AGENTS_OFF_COOKIE } from "~/lib/agent-settings"
import { PROVIDERS, type ProviderId } from "~/lib/agents/providers"
import type { StorageStats } from "~/lib/db/storage.server"
import { formatBytes } from "~/lib/format-bytes"
import { loadPreferences, type Preferences } from "~/lib/preferences"
import { applyTheme } from "~/lib/theme"
import type { SettingsAction } from "../route"
import { ActionMessage, SettingsCard, SettingsSection } from "./settings-card"
import { SETTINGS_IDS } from "./settings-nav"

type Storage = Omit<StorageStats, "path"> & { path: string | null }

/** The database: its size and contents, backups, compacting, bulk deletes; and what this browser remembers. */
export function StorageSection({ local, storage }: { local: boolean; storage: Storage }) {
  const fetcher = useFetcher<SettingsAction>()

  return (
    <SettingsSection
      id={SETTINGS_IDS.storage}
      title="Storage"
      description="Everything Anvil knows is in one SQLite file on this machine. Back it up, tidy it, or clear out what you no longer need."
    >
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
  const { counts } = storage
  const rows: [string, string | number][] = [
    ["Profile", storage.hasProfile ? "Set up" : "Not yet"],
    ["Applications", counts.applications],
    ["Archived applications", counts.archivedApplications],
    ["Tailored resumes", counts.tailoredResumes],
    ["Skill notes", counts.skillNotes],
    ["Chats", `${counts.chats} (${counts.chatMessages} messages)`],
  ]

  return (
    <SettingsCard
      id={SETTINGS_IDS.database}
      title="Database"
      description={
        local && storage.path ? (
          <span className="break-all font-mono text-xs">{storage.path}</span>
        ) : (
          "Stored on the computer Anvil runs on."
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
          Download backup
        </Button>
        <fetcher.Form method="post">
          <Button type="submit" variant="outline" size="sm" name="intent" value="compact" disabled={fetcher.state !== "idle"}>
            {pendingIntent(fetcher) === "compact" ? <IconLoader2 className="animate-spin" /> : <IconWand />}
            Compact database
          </Button>
        </fetcher.Form>
      </div>
      <p className="text-xs text-muted-foreground">
        A backup is one <code className="font-mono">.sqlite</code> file. To restore it, stop Anvil and put it in place of{" "}
        <code className="font-mono">data/anvil.sqlite</code>. Compacting merges pending changes
        {storage.walBytes > 0 && ` (${formatBytes(storage.walBytes)})`} into the file and frees space deleted data left
        behind.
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
  const [confirming, setConfirming] = useState<Cleanup | null>(null)
  const { counts } = storage
  const items: Cleanup[] = [
    {
      intent: "delete-chats",
      title: "Chat history",
      description: `${counts.chats} chat${counts.chats === 1 ? "" : "s"} with Claude Code, ${counts.chatMessages} message${counts.chatMessages === 1 ? "" : "s"}.`,
      button: "Delete chats",
      disabled: counts.chats === 0,
      confirm: {
        title: "Delete all chats?",
        description:
          "Every conversation with Claude Code in Anvil is deleted, about your resume and about each application. Your resume and applications don't change.",
      },
    },
    {
      intent: "delete-archived",
      title: "Archived applications",
      description: `${counts.archivedApplications} archived, with their job details, tailored resumes and chats.`,
      button: "Delete archived",
      disabled: counts.archivedApplications === 0,
      confirm: {
        title: `Delete ${counts.archivedApplications} archived application${counts.archivedApplications === 1 ? "" : "s"}?`,
        description:
          "They're deleted for good, with their tailored resumes and chats, and leave the dashboard calendar. Active applications stay.",
      },
    },
    {
      intent: "discard-import",
      title: "Pending resume import",
      description: storage.hasPendingImport
        ? "Text from an uploaded resume that hasn't been turned into your profile yet."
        : "None waiting.",
      button: "Discard import",
      disabled: !storage.hasPendingImport,
      confirm: {
        title: "Discard the pending import?",
        description: "The text read from your uploaded resume is deleted. Your profile doesn't change.",
      },
    },
  ]
  const pending = pendingIntent(fetcher)

  return (
    <SettingsCard id={SETTINGS_IDS.cleanup} title="Clean up" description="Delete data in bulk. These can't be undone, so download a backup first if unsure.">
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
        confirmText={confirming?.button ?? "Delete"}
        onConfirm={() => confirming && fetcher.submit({ intent: confirming.intent }, { method: "post" })}
      />
    </SettingsCard>
  )
}

/** What this browser remembers (localStorage and cookies), and a button to forget it. */
function BrowserCard() {
  const { revalidate } = useRevalidator()
  // localStorage only exists in the browser: read it after hydrating.
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [done, setDone] = useState(false)
  useEffect(() => setPrefs(loadPreferences()), [])

  const remembered = prefs
    ? [
        prefs.theme && prefs.theme !== "system" && `${prefs.theme} theme`,
        prefs.agent && `${prefs.agent === "claude" ? "Claude Code" : PROVIDERS[prefs.agent].name} as the agent`,
        ...Object.entries(prefs.models).map(([id, model]) => `${PROVIDERS[id as ProviderId].name} model ${model}`),
        prefs.skipClaudeConfirm.length > 0 &&
          `${prefs.skipClaudeConfirm.length} hidden confirmation${prefs.skipClaudeConfirm.length === 1 ? "" : "s"}`,
        prefs.skipClaudeInstall && "skipped Claude Code install",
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
      title="This browser"
      description={
        prefs && !prefs.available
          ? "This browser doesn't let Anvil save preferences, so it uses the defaults."
          : remembered.length > 0
            ? `Remembers: ${remembered.join(", ")}.`
            : "No preferences saved beyond the defaults."
      }
      aside={
        <Button type="button" variant="outline" size="sm" disabled={!prefs?.available} onClick={reset}>
          <IconRestore />
          Reset preferences
        </Button>
      }
    >
      <p className="text-xs text-muted-foreground">
        Theme, agent and model choices, "don't show again" dialogs and agent on/off switches are kept in this browser,
        not in the database. Resetting doesn't touch your data.
      </p>
      {done && (
        <p role="status" className="text-sm text-muted-foreground">
          Preferences reset on this browser.
        </p>
      )}
    </SettingsCard>
  )
}

function DeleteEverythingCard({ fetcher }: { fetcher: Fetcher }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState("")

  return (
    <SettingsCard
      id={SETTINGS_IDS.deleteAll}
      tone="danger"
      title="Delete all data"
      description="Your profile, skills, applications, tailored resumes and chats. Anvil starts over as if it were just installed."
      aside={
        <Button type="button" variant="destructive" size="sm" disabled={fetcher.state !== "idle"} onClick={() => setOpen(true)}>
          {pendingIntent(fetcher) === "delete-everything" ? <IconLoader2 className="animate-spin" /> : <IconTrash />}
          Delete everything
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
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all your data?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes your master resume, skill notes, every application with its tailored resume, and all chats.
              It can't be undone: download a backup first if you might want it back. API keys and browser preferences
              stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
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
              Type <span className="font-mono font-semibold">DELETE</span> to confirm
            </Label>
            <Input
              id="delete-confirm"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </form>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button type="submit" form="delete-everything" variant="destructive" disabled={typed !== "DELETE"}>
              Delete everything
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsCard>
  )
}
