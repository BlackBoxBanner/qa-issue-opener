/** Sprint committed/done points and burndown (PMS-RPT-003). Story points are PBI-only. */

import { isParentWorkDone } from "@/lib/backlog-progress";
import {
  calendarDateKey,
  calendarDateUtc,
} from "@/lib/bangkok-calendar";

export type SprintReportWindow = {
  id: string;
  startDate: Date;
  endDate: Date;
};

export type SprintReportItem = {
  id: string;
  kind: "PBI" | "BUG";
  storyPoints: number | null;
  status: string;
  sprintId: string | null;
  sprintCompletedId: string | null;
  completedAt: Date | null;
  taskStatuses: string[];
};

export type SprintBurndownPoint = {
  date: string;
  idealRemaining: number;
  actualRemaining: number;
};

export type SprintReportStats = {
  sprintId: string;
  committedPoints: number;
  donePoints: number;
  remainingPoints: number;
  itemCount: number;
  pbiCount: number;
  burndown: SprintBurndownPoint[];
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function utcDay(date: Date): Date {
  return calendarDateUtc(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
}

/** Inclusive calendar-day range using UTC Y-M-D (matches `@db.Date` sprint bounds). */
export function sprintCalendarDays(startDate: Date, endDate: Date): Date[] {
  const days: Date[] = [];
  let cur = utcDay(startDate);
  const end = utcDay(endDate);
  if (cur.getTime() > end.getTime()) return days;
  while (cur.getTime() <= end.getTime()) {
    days.push(cur);
    cur = calendarDateUtc(
      cur.getUTCFullYear(),
      cur.getUTCMonth(),
      cur.getUTCDate() + 1,
    );
  }
  return days;
}

export function isItemInSprintScope(
  item: Pick<SprintReportItem, "sprintId" | "sprintCompletedId">,
  sprintId: string,
): boolean {
  return item.sprintId === sprintId || item.sprintCompletedId === sprintId;
}

function pbiPoints(item: SprintReportItem): number {
  if (item.kind !== "PBI") return 0;
  return item.storyPoints ?? 0;
}

function isPbiDone(item: SprintReportItem, sprintId: string): boolean {
  if (item.kind !== "PBI") return false;
  if (pbiPoints(item) <= 0) return false;
  if (item.completedAt != null) return true;
  if (isParentWorkDone(item.taskStatuses)) return true;
  if (item.sprintCompletedId === sprintId) return true;
  return false;
}

function completionDayKey(
  item: SprintReportItem,
  sprintStart: Date,
): string | null {
  if (item.completedAt) return calendarDateKey(utcDay(item.completedAt));
  return calendarDateKey(utcDay(sprintStart));
}

export function buildSprintReport(input: {
  sprint: SprintReportWindow;
  items: SprintReportItem[];
}): SprintReportStats {
  const scoped = input.items.filter((item) =>
    isItemInSprintScope(item, input.sprint.id),
  );
  const committedPoints = scoped.reduce((sum, item) => sum + pbiPoints(item), 0);
  const doneItems = scoped.filter((item) => isPbiDone(item, input.sprint.id));
  const donePoints = doneItems.reduce((sum, item) => sum + pbiPoints(item), 0);
  const days = sprintCalendarDays(input.sprint.startDate, input.sprint.endDate);
  const lastIndex = Math.max(days.length - 1, 0);

  const doneByDay = new Map<string, number>();
  for (const item of doneItems) {
    const key = completionDayKey(item, input.sprint.startDate);
    if (!key) continue;
    doneByDay.set(key, (doneByDay.get(key) ?? 0) + pbiPoints(item));
  }

  let doneSoFar = 0;
  const burndown: SprintBurndownPoint[] = days.map((day, index) => {
    const key = calendarDateKey(day);
    doneSoFar += doneByDay.get(key) ?? 0;
    const idealRemaining =
      days.length <= 1
        ? 0
        : round1(committedPoints * ((lastIndex - index) / lastIndex));
    return {
      date: key,
      idealRemaining,
      actualRemaining: Math.max(committedPoints - doneSoFar, 0),
    };
  });

  return {
    sprintId: input.sprint.id,
    committedPoints,
    donePoints,
    remainingPoints: Math.max(committedPoints - donePoints, 0),
    itemCount: scoped.length,
    pbiCount: scoped.filter((item) => item.kind === "PBI").length,
    burndown,
  };
}
