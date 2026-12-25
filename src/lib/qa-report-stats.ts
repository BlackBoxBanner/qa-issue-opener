import { unstable_cache } from "next/cache";
import { sprintScopedTaskStatuses } from "@/lib/backlog-progress";
import { prisma } from "@/lib/db";
import {
  backlogReportMineWhere,
  backlogReportWorkspaceWhere,
  buildQaReportFromItems,
  fillReportStatusCounts,
  fillScopeCounts,
  resolvedBacklogWhere,
  type QaReportStats,
} from "@/lib/qa-report-aggregates";
import { fetchCurrentWorkspace } from "@/lib/workspace";

export type { QaReportStats } from "@/lib/qa-report-aggregates";

/** Asia/Bangkok is UTC+7 year-round (no DST). */
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

type BangkokParts = {
  year: number;
  month: number;
  day: number;
  weekday: number;
};

function bangkokParts(date: Date): BangkokParts {
  const shifted = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

/** Midnight Asia/Bangkok for a calendar Y-M-D, as a UTC Date. */
function bangkokMidnightUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day) - BANGKOK_OFFSET_MS);
}

/** Most recent Monday 00:00:00.000 in Asia/Bangkok. Exact Monday 00:00 starts the new week. */
export function mondayWeekStart(now: Date): Date {
  const { year, month, day, weekday } = bangkokParts(now);
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1;
  const monday = new Date(Date.UTC(year, month, day));
  monday.setUTCDate(monday.getUTCDate() - daysFromMonday);
  return bangkokMidnightUtc(
    monday.getUTCFullYear(),
    monday.getUTCMonth(),
    monday.getUTCDate(),
  );
}

export function addWeeks(start: Date, n: number): Date {
  return new Date(start.getTime() + n * MS_PER_WEEK);
}

export function weekKey(start: Date): string {
  const { year, month, day } = bangkokParts(start);
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Accept YYYY-MM-DD only when that calendar date is a Monday in Bangkok
 * and is not after the current week. Missing/invalid → current week.
 */
export function parseWeekParam(
  value: string | undefined,
  now: Date = new Date(),
): Date {
  const current = mondayWeekStart(now);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return current;

  const [y, m, d] = value.split("-").map(Number);
  const candidate = bangkokMidnightUtc(y, m - 1, d);
  const parts = bangkokParts(candidate);
  if (parts.weekday !== 1) return current;
  if (parts.year !== y || parts.month !== m - 1 || parts.day !== d) {
    return current;
  }
  if (candidate.getTime() > current.getTime()) return current;
  return candidate;
}

async function reportWhere(createdById?: string) {
  const workspace = await fetchCurrentWorkspace();
  return createdById
    ? backlogReportMineWhere(workspace.id, createdById)
    : backlogReportWorkspaceWhere(workspace.id);
}

async function fetchReportStats(createdById?: string): Promise<QaReportStats> {
  const where = await reportWhere(createdById);
  const d7 = daysAgo(7);
  const d30 = daysAgo(30);

  const [
    items,
    byStatus,
    byScope,
    createdLast7Days,
    createdLast30Days,
    resolvedLast7Days,
    resolvedLast30Days,
    recentResolved,
  ] = await Promise.all([
    prisma.backlogItem.findMany({
      where,
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        scope: true,
        mediaUrls: true,
        reproductionSteps: true,
        createdAt: true,
        updatedAt: true,
        sprintId: true,
        sprintCompletedId: true,
        assignee: { select: { name: true } },
        tasks: { select: { sprintId: true, status: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.backlogItem.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    prisma.backlogItem.groupBy({
      by: ["scope"],
      where,
      _count: { _all: true },
    }),
    prisma.backlogItem.count({
      where: { AND: [where, { createdAt: { gte: d7 } }] },
    }),
    prisma.backlogItem.count({
      where: { AND: [where, { createdAt: { gte: d30 } }] },
    }),
    prisma.backlogItem.count({
      where: { AND: [where, resolvedBacklogWhere({ gte: d7 })] },
    }),
    prisma.backlogItem.count({
      where: { AND: [where, resolvedBacklogWhere({ gte: d30 })] },
    }),
    prisma.backlogItem.findMany({
      where: { AND: [where, { status: "RESOLVED" }] },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: {
        id: true,
        code: true,
        title: true,
        scope: true,
        updatedAt: true,
      },
    }),
  ]);

  return buildQaReportFromItems({
    items: items.map(({ tasks, ...item }) => ({
      ...item,
      taskStatuses: sprintScopedTaskStatuses(
        item.sprintId,
        item.sprintCompletedId,
        tasks,
      ),
    })),
    statusCounts: fillReportStatusCounts(byStatus),
    scopeCounts: fillScopeCounts(byScope),
    createdLast7Days,
    createdLast30Days,
    resolvedLast7Days,
    resolvedLast30Days,
    recentResolved: recentResolved.map((row) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      scope: row.scope,
      resolvedAt: row.updatedAt,
    })),
  });
}

async function fetchWorkspaceWeekThroughput(weekStart: Date) {
  const now = new Date();
  const currentWeek = mondayWeekStart(now);
  const nextMonday = addWeeks(weekStart, 1);
  const range = { gte: weekStart, lt: nextMonday };

  const workspace = await fetchCurrentWorkspace();
  const where = backlogReportWorkspaceWhere(workspace.id);

  const [createdThisWeek, resolvedThisWeek, earliestItem, earliestResolve] =
    await Promise.all([
      prisma.backlogItem.count({
        where: { AND: [where, { createdAt: range }] },
      }),
      prisma.backlogItem.count({
        where: { AND: [where, resolvedBacklogWhere(range)] },
      }),
      prisma.backlogItem.findFirst({
        where,
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
      prisma.backlogItem.findFirst({
        where: { AND: [where, { status: "RESOLVED" }] },
        orderBy: { updatedAt: "asc" },
        select: { updatedAt: true },
      }),
    ]);

  const earliestTimes = [
    earliestItem?.createdAt.getTime(),
    earliestResolve?.updatedAt.getTime(),
  ].filter((t): t is number => typeof t === "number");

  const earliestWeek =
    earliestTimes.length > 0
      ? mondayWeekStart(new Date(Math.min(...earliestTimes)))
      : currentWeek;

  const isCurrentWeek = weekStart.getTime() === currentWeek.getTime();
  const previousStart = addWeeks(weekStart, -1);
  const nextStart = addWeeks(weekStart, 1);

  return {
    createdThisWeek,
    resolvedThisWeek,
    weekStart: weekStart.toISOString(),
    weekEnd: nextMonday.toISOString(),
    isCurrentWeek,
    previousWeek:
      previousStart.getTime() >= earliestWeek.getTime()
        ? weekKey(previousStart)
        : null,
    nextWeek: isCurrentWeek ? null : weekKey(nextStart),
  };
}

export function getQaReportStats(userId: string) {
  return unstable_cache(
    () => fetchReportStats(userId),
    ["qa-report-stats", userId],
    { revalidate: 30, tags: ["qa-report-stats", "dashboard-stats"] },
  )();
}

/** Workspace-wide progress report (PM / admin). */
export function getWorkspaceProgressStats(weekStart: Date) {
  const key = weekKey(weekStart);
  return unstable_cache(
    async () => {
      const [report, week] = await Promise.all([
        fetchReportStats(),
        fetchWorkspaceWeekThroughput(weekStart),
      ]);
      return {
        ...report,
        throughput: {
          ...report.throughput,
          ...week,
        },
      };
    },
    ["workspace-progress-stats", key],
    {
      revalidate: 30,
      tags: ["qa-report-stats", "dashboard-stats", "workspace-progress-stats"],
    },
  )();
}
