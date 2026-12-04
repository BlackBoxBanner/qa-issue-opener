import {
  bangkokTodayDate,
  calendarDateKey,
  nextWeekMonday,
  parseCalendarDateString,
  sundayWeekEnd,
} from "@/lib/bangkok-calendar";
import type { AppIssueStatus } from "@/lib/types";

export const DUE_BUCKET_IDS = [
  "overdue",
  "today",
  "week",
  "later",
  "none",
] as const;

export type DueBucketId = (typeof DUE_BUCKET_IDS)[number];

const TERMINAL: AppIssueStatus[] = ["RESOLVED", "CLOSED"];

export function isIssueOverdue(
  dueDate: Date | null | undefined,
  status: string,
  now: Date = new Date(),
): boolean {
  if (dueDate == null) return false;
  if (TERMINAL.includes(status as AppIssueStatus)) return false;
  const todayKey = calendarDateKey(bangkokTodayDate(now));
  const dueKey = calendarDateKey(dueDate);
  return dueKey < todayKey;
}

/** `dueDate` is a YYYY-MM-DD calendar string, not a local timestamp. */
export function isCalendarDateOverdue(
  dueDate: string | null | undefined,
  status: string,
  now: Date = new Date(),
): boolean {
  if (!dueDate) return false;
  const parsed = parseCalendarDateString(dueDate);
  if (!parsed) return false;
  return isIssueOverdue(parsed, status, now);
}

export function dueBucketForDate(
  dueDate: Date | null | undefined,
  status: string,
  now: Date = new Date(),
): DueBucketId {
  if (dueDate == null) return "none";
  if (isIssueOverdue(dueDate, status, now)) return "overdue";

  const today = bangkokTodayDate(now);
  const dueKey = calendarDateKey(dueDate);
  const todayKey = calendarDateKey(today);
  if (dueKey === todayKey) return "today";

  const weekEnd = sundayWeekEnd(now);
  const dueTime = dueDate.getTime();
  if (dueTime > today.getTime() && dueTime <= weekEnd.getTime()) {
    return "week";
  }
  return "later";
}

/** Due date to set when dropping a card on a due bucket column (except overdue). */
export function dueDateForBucket(
  bucket: Exclude<DueBucketId, "overdue">,
  now: Date = new Date(),
): Date | null {
  switch (bucket) {
    case "today":
      return bangkokTodayDate(now);
    case "week":
      return sundayWeekEnd(now);
    case "later":
      return nextWeekMonday(now);
    case "none":
      return null;
    default:
      return null;
  }
}

export type DueListFilter = "overdue" | "today" | "week" | "later" | "none";

export function dueListFilterRange(
  filter: DueListFilter,
  now: Date = new Date(),
): { gte?: Date; lte?: Date; lt?: Date; equals?: Date; isNull?: boolean } {
  const today = bangkokTodayDate(now);
  const weekEnd = sundayWeekEnd(now);
  const afterWeek = nextWeekMonday(now);

  switch (filter) {
    case "none":
      return { isNull: true };
    case "today":
      return { equals: today };
    case "week": {
      const afterToday = new Date(today.getTime() + 24 * 60 * 60 * 1000);
      return { gte: afterToday, lte: weekEnd };
    }
    case "later":
      return { gte: afterWeek };
    case "overdue":
      return { lt: today };
    default:
      return {};
  }
}