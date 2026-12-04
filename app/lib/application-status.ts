// Shared by server and browser code (kept out of the .server modules on purpose).
export const APPLICATION_STATUSES = ["wip", "pending", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** How each status reads in the app: "wip" is stored, "Work In Progress" is shown. */
export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  wip: "Work In Progress",
  pending: "Pending",
  rejected: "Rejected",
};
