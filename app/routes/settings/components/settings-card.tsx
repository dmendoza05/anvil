import { cn } from "~/lib/utils"
import type { SettingsAction } from "../route"

/** A section of the Settings page: a heading, a short explanation and its controls. */
export function SettingsSection({
  id,
  title,
  description,
  action,
  children,
}: {
  /** The anchor the Settings nav links to. */
  id?: string
  title: string
  description: string
  /** A button beside the heading, e.g. "Add provider". */
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section id={id} className="flex scroll-mt-4 flex-col gap-3" aria-label={title}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/**
 * One setting or group of settings, in a bordered box. `inset` drops the box,
 * for a card that's a row in a shared one (the Danger zone's red box).
 */
export function SettingsCard({
  id,
  title,
  description,
  aside,
  inset = false,
  children,
}: {
  /** The anchor the Settings nav links to. */
  id?: string
  title: React.ReactNode
  description?: React.ReactNode
  /** Shown on the right of the title: a status badge or a switch. */
  aside?: React.ReactNode
  inset?: boolean
  children?: React.ReactNode
}) {
  return (
    <div id={id} className={cn("flex scroll-mt-4 flex-col gap-4 p-4", !inset && "rounded-xl border")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-medium">{title}</h3>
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
