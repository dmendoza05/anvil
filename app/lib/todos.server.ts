import {
  getProfile,
  getResumeImport,
  getTimeZone,
  listApplications,
  listRatedSkills,
  type Application,
} from "~/lib/db/index.server"
import { localDayKey } from "~/lib/format-date"
import { checkResume, countFindingsByPage } from "~/lib/resume-check"

/**
 * The dashboard's to-do list: what the user should do next, worked out from
 * their resume and applications. Nothing is stored: an item goes away once the
 * thing it asks for is done.
 */

export type TodoKind = "resume" | "send" | "follow-up" | "skills"

export type Todo = {
  /** Stable across loads, for React keys. */
  id: string
  kind: TodoKind
  title: string
  detail: string
  /** The page where it gets done. */
  href: string
  /** Shown before the rest: overdue follow-ups and a missing resume. */
  urgent?: boolean
  /** A work-in-progress application's id: the item gets a "Mark as Pending" button. */
  markSent?: number
}

/** Days after sending before a follow-up is due. Recruiters' usual advice is 7 to 10. */
export const FOLLOW_UP_AFTER_DAYS = 7

/** Whole days from one "YYYY-MM-DD" to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

/** How each page that fixes resume issues is named in the to-do. */
const PAGE_NAMES: Record<string, string> = {
  "/resume": "Basics",
  "/skills": "Skills",
  "/experience": "Work History",
  "/projects": "Projects",
  "/education": "Education",
}

function resumeTodos(): Todo[] {
  const profile = getProfile()
  const pendingImport = getResumeImport()

  if (!profile) {
    return [
      pendingImport
        ? {
            id: "resume-import",
            kind: "resume",
            title: "Finish importing your resume",
            detail: `${pendingImport.sourceName} is uploaded. Turn it into your resume so Anvil can tailor from it.`,
            href: "/resume",
            urgent: true,
          }
        : {
            id: "resume-setup",
            kind: "resume",
            title: "Set up your resume",
            detail: "Anvil tailors every application from it. Upload a resume, import one, or type it in.",
            href: "/resume",
            urgent: true,
          },
    ]
  }

  const todos: Todo[] = []

  // Only the issues to fix: suggestions are the Resume page's business, not a to-do.
  const issues = Object.entries(countFindingsByPage(checkResume(profile)))
    .filter(([, counts]) => counts.issues > 0)
    .sort(([, a], [, b]) => b.issues - a.issues)
  const total = issues.reduce((sum, [, counts]) => sum + counts.issues, 0)
  if (total > 0) {
    const [page] = issues[0]
    const where = issues.map(([p]) => PAGE_NAMES[p] ?? "Resume").join(", ")
    todos.push({
      id: "resume-issues",
      kind: "resume",
      title: `Fix ${plural(total, "issue")} on your resume`,
      detail: `In ${where}.`,
      href: page,
    })
  }

  const skills = listRatedSkills().flatMap((g) => g.items)
  const unrated = skills.filter((s) => s.rating === null).length
  if (unrated > 0) {
    todos.push({
      id: "skills-unrated",
      kind: "skills",
      title: `Rate ${plural(unrated, "skill")}`,
      detail: "Your ratings tell Claude which skills to lead with when it tailors your resume.",
      href: "/skills",
    })
  }

  return todos
}

/** What's next for one application, if anything. */
function applicationTodo(app: Application, today: string): Todo | null {
  const job = `${app.role} at ${app.company}`

  // Work in progress: send it, then mark it Pending. What's missing to send it well comes first in the detail.
  if (app.status === "wip") {
    const before = !app.jobDescription
      ? "Add the job description and tailor your resume to it, then send it."
      : !app.resume
        ? "Tailor your resume for it first, then send it."
        : "Your tailored resume is ready."
    return {
      id: `send-${app.id}`,
      kind: "send",
      title: `Send your application to ${app.company}`,
      detail: `${app.role}. ${before} Once it's sent, mark it as Pending.`,
      href: app.jobDescription ? `/applications/${app.id}/resume` : `/applications/${app.id}/edit`,
      markSent: app.id,
    }
  }

  if (app.status === "pending" && !app.respondedOn) {
    const sent = app.submittedOn ?? app.startedOn
    const days = daysBetween(sent, today)
    if (days >= FOLLOW_UP_AFTER_DAYS) {
      return {
        id: `follow-up-${app.id}`,
        kind: "follow-up",
        title: `Follow up with ${app.company}`,
        detail: `You sent ${job} ${plural(days, "day")} ago and haven't heard back. A short, polite note is fair game.`,
        href: `/applications/${app.id}/edit`,
        urgent: days >= FOLLOW_UP_AFTER_DAYS * 2,
      }
    }
  }

  return null
}

/**
 * Everything to do: urgent things first, then fixing the resume, following up,
 * sending what's in progress, and rating skills.
 */
export function listTodos(): Todo[] {
  const today = localDayKey(new Date(), getTimeZone())
  // Oldest first: the application that has waited longest is the one to get to.
  const apps = listApplications().reverse()
  const order: TodoKind[] = ["resume", "follow-up", "send", "skills"]
  const todos = [
    ...resumeTodos(),
    ...apps.map((app) => applicationTodo(app, today)).filter((t): t is Todo => t !== null),
  ]
  return todos
    .map((todo, i) => ({ todo, i }))
    .sort(
      (a, b) =>
        Number(!!b.todo.urgent) - Number(!!a.todo.urgent) ||
        order.indexOf(a.todo.kind) - order.indexOf(b.todo.kind) ||
        a.i - b.i,
    )
    .map(({ todo }) => todo)
}
