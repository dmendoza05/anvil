import { Link } from "react-router"
import { cn } from "cn"

import { AppShell } from "~/components/app-shell/app-shell"
import { Button } from "~/components/ui/button"

/**
 * The frame of a page that edits one section of the master resume
 * (Experience, Projects, Education, Languages): its heading, and a prompt to
 * set up the profile first when there isn't one.
 */
export function SectionPage({
  title,
  description,
  meta,
  hasProfile,
  fullWidth = false,
  children,
}: {
  title: string
  description: string
  /** A short count at the end of the heading row: "4 roles". */
  meta?: React.ReactNode
  hasProfile: boolean
  /** Let the entries use the page's whole width, instead of a readable column. */
  fullWidth?: boolean
  children: React.ReactNode
}) {
  return (
    <AppShell crumbs={[{ label: "Master Resume", to: "/resume" }, { label: title }]}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {hasProfile && meta && <p className="text-sm text-muted-foreground tabular-nums">{meta}</p>}
      </header>

      {hasProfile ? (
        <div className={cn("flex flex-col gap-3", !fullWidth && "max-w-4xl")}>{children}</div>
      ) : (
        <section className="flex flex-col items-center gap-3 rounded-xl border p-10 text-center">
          <p className="text-sm text-muted-foreground">
            Set up your master resume first. Uploading a resume fills in this section to start from.
          </p>
          <Button variant="outline" nativeButton={false} render={<Link to="/resume" />}>
            Set up profile
          </Button>
        </section>
      )}
    </AppShell>
  )
}

/** "1 role", "3 roles". */
export function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}
