import {
  bangkokTodayDate,
  calendarDateKey,
  calendarDateUtc,
  mondayWeekStart,
  parseCalendarDateString,
  sundayWeekEnd,
} from "@/lib/bangkok-calendar";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const TIMELINE_VIEW_CAP = 300;

export type IssueViewMode = "list" | "gantt" | "calendar" | "people";

export function parseIssueView(value: string | undefined): IssueViewMode {
  if (value === "gantt" || value === "calendar" || value === "people") {
    return value;
  }
  return "list";
}

export type TimelineIssueDates = {
  startDate: string | null;
  dueDate: string | null;
};

/** Bar span on the Gantt axis, or null when neither date is set. */
export function issueBarSpan(dates: TimelineIssueDates): {
  start: Date;
  end: Date;
} | null {
  const start = dates.startDate
    ? parseCalendarDateString(dates.startDate)
    : null;
  const due = dates.dueDate ? parseCalendarDateString(dates.dueDate) : null;
  if (!start && !due) return null;
  if (start && due) {
    if (due.getTime() < start.getTime()) {
      return { start: due, end: start };
    }
    return { start, end: due };
  }
  const day = (start ?? due)!;
  return { start: day, end: day };
}

export function dayOffset(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

export function inclusiveDayCount(start: Date, end: Date): number {
  return dayOffset(start, end) + 1;
}

export function ganttWindow(
  issues: TimelineIssueDates[],
  now: Date = new Date(),
): { rangeStart: Date; rangeEnd: Date; totalDays: number } {
  const today = bangkokTodayDate(now);
  let min: Date | null = null;
  let max: Date | null = null;

  for (const issue of issues) {
    const span = issueBarSpan(issue);
    if (!span) continue;
    if (!min || span.start.getTime() < min.getTime()) min = span.start;
    if (!max || span.end.getTime() > max.getTime()) max = span.end;
  }

  if (!min || !max) {
    min = mondayWeekStart(today);
    max = sundayWeekEnd(today);
  } else {
    if (today.getTime() < min.getTime()) min = today;
    if (today.getTime() > max.getTime()) max = today;
    min = mondayWeekStart(min);
    max = sundayWeekEnd(max);
  }

  const totalDays = inclusiveDayCount(min, max);
  return { rangeStart: min, rangeEnd: max, totalDays };
}

export function ganttWeekMarkers(
  rangeStart: Date,
  totalDays: number,
): Array<{ offsetDays: number; weekStart: Date }> {
  const markers: Array<{ offsetDays: number; weekStart: Date }> = [];
  let cursor = rangeStart;
  while (dayOffset(rangeStart, cursor) < totalDays) {
    markers.push({
      offsetDays: dayOffset(rangeStart, cursor),
      weekStart: cursor,
    });
    cursor = new Date(cursor.getTime() + 7 * MS_PER_DAY);
  }
  return markers;
}

export function barLayout(
  span: { start: Date; end: Date },
  rangeStart: Date,
  totalDays: number,
): { leftPct: number; widthPct: number } | null {
  const startOff = dayOffset(rangeStart, span.start);
  const endOff = dayOffset(rangeStart, span.end);
  if (endOff < 0 || startOff >= totalDays) return null;
  const clampedStart = Math.max(0, startOff);
  const clampedEnd = Math.min(totalDays - 1, endOff);
  const widthDays = clampedEnd - clampedStart + 1;
  return {
    leftPct: (clampedStart / totalDays) * 100,
    widthPct: (widthDays / totalDays) * 100,
  };
}

export function parseMonthParam(
  month: string | undefined,
  now: Date = new Date(),
): { year: number; month: number } {
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-").map(Number);
    if (m >= 1 && m <= 12) {
      return { year: y, month: m - 1 };
    }
  }
  const today = bangkokTodayDate(now);
  return {
    year: today.getUTCFullYear(),
    month: today.getUTCMonth(),
  };
}

export function formatMonthParam(year: number, month: number): string {
  const m = String(month + 1).padStart(2, "0");
  return `${year}-${m}`;
}

export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const d = calendarDateUtc(year, month, 1);
  d.setUTCMonth(d.getUTCMonth() + delta);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export type MonthGridCell = {
  dateKey: string;
  inMonth: boolean;
};

/** Monday–Sunday weeks covering the month (Bangkok calendar dates). */
export function buildMonthGrid(year: number, month: number): MonthGridCell[] {
  const first = calendarDateUtc(year, month, 1);
  const gridStart = mondayWeekStart(first);
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  const gridEnd = sundayWeekEnd(lastDay);
  const cells: MonthGridCell[] = [];
  let cursor = gridStart;
  while (cursor.getTime() <= gridEnd.getTime()) {
    const dateKey = calendarDateKey(cursor);
    cells.push({
      dateKey,
      inMonth:
        cursor.getUTCFullYear() === year && cursor.getUTCMonth() === month,
    });
    cursor = new Date(cursor.getTime() + MS_PER_DAY);
  }
  return cells;
}

export function groupIssuesByDueDate<T extends { dueDate: string | null }>(
  issues: T[],
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const issue of issues) {
    if (!issue.dueDate) continue;
    const list = map.get(issue.dueDate) ?? [];
    list.push(issue);
    map.set(issue.dueDate, list);
  }
  return map;
}

export type AssigneeLane<T> = {
  assigneeId: string | null;
  assigneeName: string;
  issues: T[];
};

export function buildAssigneeLanes<
  T extends {
    assigneeId: string | null;
    assignee?: { name: string } | null;
  },
>(issues: T[], unassignedLabel: string): AssigneeLane<T>[] {
  const byId = new Map<string | null, T[]>();
  for (const issue of issues) {
    const key = issue.assigneeId;
    const list = byId.get(key) ?? [];
    list.push(issue);
    byId.set(key, list);
  }

  const lanes: AssigneeLane<T>[] = [];
  const named: AssigneeLane<T>[] = [];

  for (const [assigneeId, laneIssues] of byId.entries()) {
    if (laneIssues.length === 0) continue;
    if (assigneeId == null) continue;
    const name = laneIssues[0]?.assignee?.name ?? "";
    named.push({ assigneeId, assigneeName: name, issues: laneIssues });
  }

  named.sort((a, b) =>
    a.assigneeName.localeCompare(b.assigneeName, undefined, {
      sensitivity: "base",
    }),
  );
  lanes.push(...named);

  const unassigned = byId.get(null);
  if (unassigned?.length) {
    lanes.push({
      assigneeId: null,
      assigneeName: unassignedLabel,
      issues: unassigned,
    });
  }

  return lanes;
}

export const STATUS_BAR_COLORS: Record<string, string> = {
  OPEN: "#87909e",
  IN_PROGRESS: "#4f46c8",
  DEPLOY_PENDING: "#fdab3d",
  READY_TO_SHIP: "#579bfc",
  SENT_BACK_TO_QA: "#f5c542",
  RESOLVED: "#2ecd6f",
  CLOSED: "#64748b",
  REOPENED: "#e8384f",
  TODO: "#87909e",
  IN_QA: "#fdab3d",
  FAILED_QA: "#e8384f",
  DONE: "#2ecd6f",
  CANCELLED: "#64748b",
};

export function statusBarColor(status: string): string {
  return STATUS_BAR_COLORS[status] ?? "#87909e";
}