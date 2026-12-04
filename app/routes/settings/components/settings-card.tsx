import { cn } from "~/lib/utils"
import type { SettingsAction } from "../route"

/** A section of the Settings page: a heading, a short explanation and its controls. */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  )
}

/** One setting or group of settings, in a bordered box. */
export function SettingsCard({
  title,
  description,
  aside,
  tone,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** Shown on the right of the title: a status badge or a switch. */
  aside?: React.ReactNode
  tone?: "danger"
  children?: React.ReactNode
}) {
  return (
    <div className={cn("flex flex-col gap-4 rounded-xl border p-4", tone === "danger" && "border-destructive/40")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className={cn("font-medium", tone === "danger" && "text-destructive")}>{title}</h3>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </div>
  )
}

/** The result of the last action a form sent, when it was one of `intents`. */
export function ActionMessage({ result, intents }: { result: SettingsAction | undefined; intents: string[] }) {
  if (!result || !intents.includes(result.intent)) return null
  return (
    <p role="status" className={cn("text-sm", result.ok ? "text-muted-foreground" : "text-destructive")}>
      {result.message}
    </p>
  )
}
