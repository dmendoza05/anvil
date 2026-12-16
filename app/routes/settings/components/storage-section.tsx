import { useFetcher } from "react-router"
import { IconDatabaseExport, IconLoader2, IconWand } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import type { StorageStats } from "~/lib/db/storage.server"
import { formatBytes } from "~/lib/format-bytes"
import { useT } from "~/lib/i18n"
import type { SettingsAction } from "../route"
import { ActionMessage, SettingsCard, SettingsSection } from "./settings-card"
import { SETTINGS_IDS } from "./settings-nav"

export type Storage = Omit<StorageStats, "path"> & { path: string | null }

/** The database: its size and contents, backups and compacting. Deleting and resetting are in the Danger zone. */
export function StorageSection({ local, storage }: { local: boolean; storage: Storage }) {
  const t = useT()
  const fetcher = useFetcher<SettingsAction>()

  return (
    <SettingsSection id={SETTINGS_IDS.storage} title={t("storage.title")} description={t("storage.description")}>
      <DatabaseCard storage={storage} local={local} fetcher={fetcher} />
    </SettingsSection>
  )
}

export type Fetcher = ReturnType<typeof useFetcher<SettingsAction>>

export function pendingIntent(fetcher: Fetcher) {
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
