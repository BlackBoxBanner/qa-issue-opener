/** Ticket intake state machine (PMS-TKT-003–010). */

export const TICKET_STATUS_VALUES = [
  "OPEN",
  "NEEDS_INFO",
  "ACKNOWLEDGING",
  "ACKNOWLEDGED",
  "TRIAGED",
  "SENT_TO_BACKLOG",
  "CANCELLED",
] as const;

export type TicketStatus = (typeof TICKET_STATUS_VALUES)[number];

export const TICKET_TYPE_VALUES = ["INCIDENT", "REQUEST"] as const;
export type TicketType = (typeof TICKET_TYPE_VALUES)[number];

export const TICKET_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> =
  {
    OPEN: ["NEEDS_INFO", "ACKNOWLEDGING", "CANCELLED"],
    NEEDS_INFO: ["OPEN", "ACKNOWLEDGING", "CANCELLED"],
    ACKNOWLEDGING: [
      "ACKNOWLEDGED",
      "SENT_TO_BACKLOG",
      "OPEN",
      "NEEDS_INFO",
      "CANCELLED",
    ],
    ACKNOWLEDGED: ["TRIAGED", "SENT_TO_BACKLOG", "CANCELLED"],
    TRIAGED: ["SENT_TO_BACKLOG", "CANCELLED"],
    SENT_TO_BACKLOG: [],
    CANCELLED: [],
  };

export class TicketTransitionError extends Error {
  readonly from: TicketStatus;
  readonly to: TicketStatus;

  constructor(from: TicketStatus, to: TicketStatus) {
    super(`Cannot move ticket from ${from} to ${to}`);
    this.name = "TicketTransitionError";
    this.from = from;
    this.to = to;
  }
}

export function isTicketStatus(value: string): value is TicketStatus {
  return (TICKET_STATUS_VALUES as readonly string[]).includes(value);
}

export function isTicketType(value: string): value is TicketType {
  return (TICKET_TYPE_VALUES as readonly string[]).includes(value);
}

export function nextTicketStatuses(from: TicketStatus): TicketStatus[] {
  return [...(TICKET_TRANSITIONS[from] ?? [])];
}

export function canTransitionTicket(
  from: TicketStatus,
  to: TicketStatus,
): boolean {
  return nextTicketStatuses(from).includes(to);
}

export function assertTicketTransition(
  from: TicketStatus,
  to: TicketStatus,
): void {
  if (!canTransitionTicket(from, to)) {
    throw new TicketTransitionError(from, to);
  }
}

/** PBI for request, BUG for incident (PMS-TKT-010, PMS-BL-001). */
export function backlogKindFromTicketType(type: TicketType): "PBI" | "BUG" {
  return type === "REQUEST" ? "PBI" : "BUG";
}

/** Effort is stored as integer minutes; UI may show hours to one decimal. */
export const MAX_ACK_EFFORT_MINUTES = 10_080; // 7 days

export function effortHoursToMinutes(hours: number): number {
  if (!Number.isFinite(hours) || hours <= 0) {
    throw new RangeError("Acknowledgement effort must be greater than 0");
  }
  const minutes = Math.round(hours * 60);
  if (minutes < 1 || minutes > MAX_ACK_EFFORT_MINUTES) {
    throw new RangeError(
      `Acknowledgement effort must be between 1 and ${MAX_ACK_EFFORT_MINUTES} minutes`,
    );
  }
  return minutes;
}

export function effortMinutesToHours(minutes: number): number {
  return Math.round((minutes / 60) * 10) / 10;
}

/** Integer minutes for QA time filing a backlog BUG (PMS-EFF-003 / QA reporting). */
export function parseReportingEffortMinutes(minutes: number): number {
  if (!Number.isFinite(minutes) || !Number.isInteger(minutes)) {
    throw new RangeError("Reporting effort must be a whole number of minutes");
  }
  if (minutes < 1 || minutes > MAX_ACK_EFFORT_MINUTES) {
    throw new RangeError(
      `Reporting effort must be between 1 and ${MAX_ACK_EFFORT_MINUTES} minutes`,
    );
  }
  return minutes;
}

/** Wall-clock session from start acknowledging to mark acknowledged (PMS-TKT-006). */
export function acknowledgementEffortMinutes(
  startedAt: Date,
  completedAt: Date,
): number {
  const ms = completedAt.getTime() - startedAt.getTime();
  if (!Number.isFinite(ms) || ms < 0) {
    throw new RangeError("Invalid acknowledgement session duration");
  }
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes > MAX_ACK_EFFORT_MINUTES) {
    throw new RangeError(
      `Acknowledgement effort must be between 1 and ${MAX_ACK_EFFORT_MINUTES} minutes`,
    );
  }
  return minutes;
}
