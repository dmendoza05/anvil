// Shared by server and browser code (kept out of the .server modules on purpose).
import { STATUS_LABELS, type ApplicationStatus } from "./application-status"
import { RESUME_TEMPLATE_INFO, type ResumeTemplate } from "./resume-templates"

/**
 * What an application's history records (the application_events table). Each kind is
 * something a dashboard can count over time: how many were added or sent this month,
 * how long a response took, how often a resume is reworked.
 */
export const APPLICATION_EVENT_KINDS = [
  "created",
  "status",
  "archived",
  "unarchived",
  "details",
  "resume-tailored",
  "resume-edited",
  "resume-reset",
  "template",
  "cover-letter-started",
  "cover-letter-written",
  "cover-letter-edited",
  "cover-letter-cleared",
] as const
export type ApplicationEventKind = (typeof APPLICATION_EVENT_KINDS)[number]

/** The application fields a "details" event lists, by the name the event stores. */
export const DETAIL_FIELD_LABELS = {
  company: "company",
  role: "position",
  jobUrl: "job link",
  jobDescription: "description",
  responsibilities: "responsibilities",
  location: "location",
  workType: "work type",
  mustHaves: "requirements",
  niceToHaves: "nice-to-haves",
  startedOn: "start date",
  submittedOn: "sent date",
  respondedOn: "response date",
} as const
export type DetailField = keyof typeof DETAIL_FIELD_LABELS

/** Each kind's detail: what it changed from and to, or how many times on that day. */
export type ApplicationEventDetail = {
  created: { status: ApplicationStatus }
  status: { from: ApplicationStatus; to: ApplicationStatus }
  archived: null
  unarchived: null
  details: { fields: DetailField[] }
  "resume-tailored": null
  /** Edits on one day add up in one event. */
  "resume-edited": { count: number }
  "resume-reset": null
  template: { from: ResumeTemplate; to: ResumeTemplate }
  "cover-letter-started": null
  "cover-letter-written": null
  "cover-letter-edited": { count: number }
  "cover-letter-cleared": null
}

export type ApplicationEvent = {
  [K in ApplicationEventKind]: {
    id: number
    applicationId: number
    kind: K
    detail: ApplicationEventDetail[K]
    /** An ISO timestamp, or just a day ("2026-12-05") for an event worked out from the dates the user gave. */
    at: string
    /**
     * Worked out when history began (migration 16), from the dates the application already had,
     * rather than recorded as it happened.
     */
    inferred: boolean
  }
}[ApplicationEventKind]

const list = (items: string[]) =>
  items.length <= 2 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`

const times = (count: number) => (count === 1 ? "" : ` (${count} times)`)

/** A sentence for the timeline: "Status changed from Pending to Rejected". */
export function describeEvent(event: ApplicationEvent): string {
  switch (event.kind) {
    case "created":
      return `Added as ${STATUS_LABELS[event.detail.status]}`
    case "status":
      return `Status changed from ${STATUS_LABELS[event.detail.from]} to ${STATUS_LABELS[event.detail.to]}`
    case "archived":
      return "Archived"
    case "unarchived":
      return "Unarchived"
    case "details":
      return `Job details edited: ${list(event.detail.fields.map((f) => DETAIL_FIELD_LABELS[f]))}`
    case "resume-tailored":
      return "Resume tailored for this job"
    case "resume-edited":
      return `Tailored resume edited${times(event.detail.count)}`
    case "resume-reset":
      return "Tailored resume discarded, starting over from your resume"
    case "template":
      return `Template changed from ${RESUME_TEMPLATE_INFO[event.detail.from].label} to ${RESUME_TEMPLATE_INFO[event.detail.to].label}`
    case "cover-letter-started":
      return "Cover letter started"
    case "cover-letter-written":
      return "Cover letter written"
    case "cover-letter-edited":
      return `Cover letter edited${times(event.detail.count)}`
    case "cover-letter-cleared":
      return "Cover letter deleted, to start over"
  }
}
