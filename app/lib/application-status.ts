// Shared by server and browser code (kept out of the .server modules on purpose).
export const APPLICATION_STATUSES = ["wip", "pending", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** How each status reads in the app: "wip" is stored, "Work In Progress" is shown. */
export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  wip: "Work In Progress",
  pending: "Pending",
  rejected: "Rejected",
};

/**
 * A line for the top of each status's page, nudging the user along:
 * send what's ready, follow up on what's waiting, shake off what didn't work out.
 * One is shown per day (see statusMessage).
 */
export const STATUS_MESSAGES: Record<ApplicationStatus, readonly string[]> = {
  wip: [
    "These won't apply themselves. Polish them up, then hit send.",
    "A perfect application in your drafts loses to a good one in their inbox.",
    "Tailored and ready? The send button is right there.",
    "Done beats perfect. Send it before the posting closes.",
    "No hiring manager has ever said yes to an application they never got.",
  ],
  pending: [
    "Patience is a virtue, and so is a well-timed follow-up. Give it a week, then check in.",
    "While you wait, find the hiring manager on LinkedIn and send a short, friendly note.",
    "No news is just no news. The best way to wait is to keep applying.",
    "A referral beats a cold application. Know anyone at these companies? Now's the time to ask.",
    "Recruiters are busy, not ignoring you. A polite follow-up after 7 to 10 days is fair game.",
  ],
  rejected: [
    "Better luck next time. Their loss is your next application's gain.",
    "Every no gets you one step closer to a yes. Onward.",
    "Not this one. If you can, ask for feedback, then take what you learn to the next application.",
    "Rejection is just redirection. The right role is still out there.",
    "Even great candidates hear no more often than yes. Keep going.",
  ],
};

/** Today's message for a status. It changes daily, and server and browser agree on it. */
export function statusMessage(status: ApplicationStatus, date = new Date()): string {
  const messages = STATUS_MESSAGES[status];
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return messages[day % messages.length];
}
