import { useId, useState } from "react"
import { useFetcher } from "react-router"
import {
  IconBolt,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClockHour4,
  IconCoin,
  IconHeartHandshake,
  IconLoader2,
  IconPigMoney,
  IconPlus,
  IconRocket,
  IconSettingsAutomation,
  IconSparkles,
  IconTrendingUp,
  IconUsersGroup,
  IconX,
} from "@tabler/icons-react"
import { cn } from "cn"

import { agentName, useAgentChoice, useCanRunAgent } from "~/components/claude-run"
import { Button } from "~/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "~/components/ui/dropdown-menu"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { MAX_BULLET } from "~/lib/resume-limits"
import type { RewordResult } from "~/routes/api/reword-bullet/route"

// ---------- what did you do? ----------

type Achievement = {
  kind: string
  /** The button's question-like label: what the user did. */
  label: string
  icon: React.ReactNode
  /** Verbs that start a bullet of this kind; clicking one starts the bullet with it. */
  verbs: string[]
  /** Examples for the two fields, written as a bullet's two halves. */
  what: string
  result: string
}

/**
 * The wizard's "What did you do?" buttons: kinds of accomplishment that make
 * strong bullets, each with example halves of a bullet to show the shape
 * (what you did, then what came of it).
 */
export const ACHIEVEMENTS: Achievement[] = [
  {
    kind: "launch",
    label: "Released a product or feature",
    icon: <IconRocket />,
    verbs: ["Launched", "Shipped", "Built", "Released"],
    what: "Launched a self-serve billing portal for small-business customers",
    result: "used by 2,000 accounts within 3 months",
  },
  {
    kind: "revenue",
    label: "Made the company money",
    icon: <IconCoin />,
    verbs: ["Grew", "Drove", "Closed", "Generated"],
    what: "Built a referral program for the mobile app",
    result: "adding $1.2M in yearly revenue",
  },
  {
    kind: "costs",
    label: "Reduced costs",
    icon: <IconPigMoney />,
    verbs: ["Cut", "Reduced", "Consolidated", "Renegotiated"],
    what: "Moved nightly batch jobs to spot instances",
    result: "cutting cloud spend by 35%",
  },
  {
    kind: "time",
    label: "Saved time or automated work",
    icon: <IconSettingsAutomation />,
    verbs: ["Automated", "Streamlined", "Simplified", "Replaced"],
    what: "Automated the weekly sales report with Python and Airflow",
    result: "saving the team 6 hours a week",
  },
  {
    kind: "speed",
    label: "Made something faster or more reliable",
    icon: <IconBolt />,
    verbs: ["Optimized", "Improved", "Stabilized", "Redesigned"],
    what: "Optimized checkout API queries with new indexes and caching",
    result: "cutting p95 latency from 900 ms to 200 ms",
  },
  {
    kind: "growth",
    label: "Grew users or customers",
    icon: <IconTrendingUp />,
    verbs: ["Grew", "Increased", "Expanded", "Redesigned"],
    what: "Redesigned the onboarding flow for new sign-ups",
    result: "raising activation from 40% to 55%",
  },
  {
    kind: "people",
    label: "Led or mentored people",
    icon: <IconUsersGroup />,
    verbs: ["Led", "Mentored", "Managed", "Hired"],
    what: "Led a team of 5 engineers through a platform rewrite",
    result: "delivering 2 weeks ahead of schedule",
  },
  {
    kind: "process",
    label: "Improved how the team works",
    icon: <IconClockHour4 />,
    verbs: ["Introduced", "Standardized", "Established", "Organized"],
    what: "Introduced code review guidelines and CI checks",
    result: "reducing production bugs by 25%",
  },
  {
    kind: "customers",
    label: "Helped customers",
    icon: <IconHeartHandshake />,
    verbs: ["Resolved", "Supported", "Trained", "Onboarded"],
    what: "Resolved escalated support tickets for enterprise accounts",
    result: "keeping customer satisfaction at 95%",
  },
]

/** What the wizard knows about the role, for the AI's rewording (see rewordRequestSchema). */
export type RoleContext = {
  title: string
  company: string
  location: string
  start: string
  end: string
  /** The role's bullets so far. */
  others: string[]
}

/** How many of the buttons show before "Show more". */
const FIRST = 3

/**
 * The "What did you do?" buttons, one picked at a time: the first three, and
 * the rest behind "Show more". Picking one opens a short guided form under
 * the buttons: what you did (starting with a verb, which a chip can fill in)
 * and what came of it. Its "Add bullet" menu adds them as they are, or has AI
 * reword them first, and hands the bullet to `onAdd`. Picking another button
 * switches to it; picking the same one again closes it.
 */
export function AchievementPicker({
  onAdd,
  context,
  disabled,
}: {
  onAdd: (bullet: string) => void
  /** Read when the AI is asked, so it's what the wizard holds then. */
  context: () => RoleContext
  disabled?: boolean
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const achievement = ACHIEVEMENTS.find((a) => a.kind === selected)
  // The picked one stays in view when the list is folded back.
  const shown = more ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a, i) => i < FIRST || a.kind === selected)
  const hidden = ACHIEVEMENTS.length - FIRST

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="What you did there (pick one)">
        {shown.map((a) => {
          const active = selected === a.kind
          return (
            <button
              key={a.kind}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => setSelected(active ? null : a.kind)}
              className={cn(
                "flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-start text-xs font-medium transition-colors outline-none",
                "hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/30",
                "disabled:cursor-not-allowed disabled:opacity-60",
                active && "border-primary bg-primary/10 ring-1 ring-primary",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-lg [&_svg]:size-3.5",
                  active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {a.icon}
              </span>
              <span className="min-w-0 flex-1">{a.label}</span>
            </button>
          )
        })}
      </div>
      <Button type="button" variant="ghost" size="xs" className="self-start" onClick={() => setMore((m) => !m)}>
        {more ? <IconChevronUp /> : <IconChevronDown />}
        {more ? "Show fewer" : `Show ${hidden} more`}
      </Button>

      {achievement && (
        <AchievementForm
          key={achievement.kind}
          achievement={achievement}
          context={context}
          disabled={disabled}
          onClose={() => setSelected(null)}
          onAdd={onAdd}
        />
      )}
    </div>
  )
}

function AchievementForm({
  achievement,
  context,
  disabled,
  onClose,
  onAdd,
}: {
  achievement: Achievement
  context: () => RoleContext
  disabled?: boolean
  onClose: () => void
  onAdd: (bullet: string) => void
}) {
  const id = useId()
  const [what, setWhat] = useState("")
  const [result, setResult] = useState("")
  const [justAdded, setJustAdded] = useState(false)
  const bullet = [what.trim().replace(/[.,;]+$/, ""), result.trim().replace(/\.+$/, "")].filter(Boolean).join(", ")

  // AI rewording: the agent saved in this browser (as elsewhere in Anvil), and the bullet it was asked about.
  const canRun = useCanRunAgent()
  const choice = useAgentChoice()
  const agent = choice.agent ?? "claude"
  const who = agent === "claude" ? "Claude" : choice.model || agentName(agent)
  const reword = useFetcher<RewordResult>()
  const [askedFor, setAskedFor] = useState<string | null>(null)
  const asking = reword.state !== "idle"
  const answer = askedFor !== null && !asking ? reword.data : undefined

  // Shown when Add or Reword is used with both boxes empty.
  const [empty, setEmpty] = useState(false)
  /** False (and says so, pointing at the first box) when there's nothing written yet. */
  const written = () => {
    if (bullet) return true
    setEmpty(true)
    document.getElementById(`${id}-what`)?.focus()
    return false
  }

  /** Adds `text` to the role and starts the form over for the next bullet. */
  const add = (text: string) => {
    if (!text.trim()) return void written()
    onAdd(text.slice(0, MAX_BULLET))
    setWhat("")
    setResult("")
    setAskedFor(null)
    setJustAdded(true)
  }
  const askAi = () => {
    if (!written()) return
    setAskedFor(bullet)
    setJustAdded(false)
    reword.submit(
      {
        request: JSON.stringify({ ...context(), kind: achievement.label, bullet }),
        agent,
        ...(agent !== "claude" && { model: choice.model }),
      },
      { method: "post", action: "/api/reword-bullet" },
    )
  }

  return (
    <section
      aria-label={achievement.label}
      className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3"
      // Enter in these fields adds the bullet as it is; it mustn't submit the wizard.
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && e.target instanceof HTMLInputElement) {
          e.preventDefault()
          add(bullet)
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{achievement.label}</p>
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Close" onClick={onClose}>
          <IconX />
        </Button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-what`}>What did you do?</Label>
        <div className="flex flex-wrap gap-1.5">
          {achievement.verbs.map((verb) => (
            <button
              key={verb}
              type="button"
              disabled={disabled}
              onClick={() => {
                // Starts the bullet with the verb, replacing one picked before.
                const rest = what.replace(new RegExp(`^(${achievement.verbs.join("|")})\\b\\s*`), "")
                setWhat(`${verb} ${rest}`)
                document.getElementById(`${id}-what`)?.focus()
              }}
              className="rounded-full border bg-card px-2.5 py-0.5 text-xs transition-colors outline-none hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/30"
            >
              {verb}…
            </button>
          ))}
        </div>
        <Input
          id={`${id}-what`}
          value={what}
          onChange={(e) => {
            setWhat(e.target.value)
            setJustAdded(false)
            setEmpty(false)
          }}
          placeholder={achievement.what}
          maxLength={MAX_BULLET}
          autoComplete="off"
          autoFocus
          readOnly={disabled}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-result`}>What came of it?</Label>
        <Input
          id={`${id}-result`}
          value={result}
          onChange={(e) => {
            setResult(e.target.value)
            setEmpty(false)
          }}
          placeholder={achievement.result}
          maxLength={MAX_BULLET}
          autoComplete="off"
          aria-describedby={`${id}-result-hint`}
          readOnly={disabled}
        />
        <p id={`${id}-result-hint`} className="text-xs text-muted-foreground">
          A number makes it stronger, if you know one. Leave it empty if you don't.
        </p>
      </div>

      {bullet && (
        <p className="rounded-lg bg-background px-3 py-2 text-sm">
          <span className="text-muted-foreground">• </span>
          {bullet}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger disabled={disabled || asking} render={<Button type="button" size="sm" />}>
            {asking ? <IconLoader2 className="animate-spin" /> : <IconPlus />}
            {asking ? `Rewording with ${who}…` : "Add bullet"}
            {!asking && <IconChevronDown />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuItem onClick={() => add(bullet)}>
              <IconPlus />
              Add bullet as is
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!canRun} onClick={askAi}>
              <IconSparkles />
              <span className="flex flex-col">
                Use AI to reword it
                <span className="text-xs text-muted-foreground">
                  {canRun ? `With ${who}. You pick a version.` : "Set up Claude Code or an AI provider in Settings."}
                </span>
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {empty && (
          <p role="alert" className="text-xs text-destructive">
            Write what you did, or what came of it, first.
          </p>
        )}
        {justAdded && (
          <p role="status" className="flex items-center gap-1 text-xs text-muted-foreground">
            <IconCheck className="size-3.5 text-primary" />
            Added below. Write another, or pick something else.
          </p>
        )}
      </div>

      {answer?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {answer.error}
        </p>
      )}

      {answer?.ok && (
        <div className="flex flex-col gap-2 rounded-lg border bg-background p-3" aria-live="polite">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <IconSparkles className="size-3.5 text-primary" />
            Pick a version to add. You can still edit it in the list below.
          </p>
          <ul className="flex flex-col gap-2">
            {answer.options.map((option) => (
              <li key={option} className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">{option}</span>
                <Button type="button" variant="outline" size="xs" disabled={disabled} onClick={() => add(option)}>
                  <IconPlus />
                  Add
                </Button>
              </li>
            ))}
          </ul>
          {answer.question && (
            <p className="rounded-lg border border-dashed px-3 py-2 text-sm">
              <span className="text-muted-foreground">To make it stronger: </span>
              {answer.question}{" "}
              <span className="text-muted-foreground">Add it under "What came of it?" and reword again.</span>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" size="xs" disabled={disabled} onClick={() => add(askedFor ?? bullet)}>
              Keep mine instead
            </Button>
            <Button type="button" variant="ghost" size="xs" disabled={disabled} onClick={askAi}>
              <IconSparkles />
              Reword again
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
