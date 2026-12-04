import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import {
  ISSUE_SCOPE_VALUES,
  ISSUE_STATUS_VALUES,
  type AppIssueScope,
  type AppIssueStatus,
} from "@/lib/types";

const OPEN_PIPELINE: AppIssueStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "DEPLOY_PENDING",
  "READY_TO_SHIP",
  "SENT_BACK_TO_QA",
  "REOPENED",
];

/** Asia/Bangkok is UTC+7 year-round (no DST). */
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function avg(nums: number[]) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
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

export type QaReportStats = {
  generatedAt: string;
  totals: {
    reported: number;
    inPipeline: number;
    waitingVerification: number;
    resolved: number;
    cancelled: number;
    reopened: number;
    withMedia: number;
    withReproductionSteps: number;
  };
  rates: {
    resolveRate: number;
    cancelRate: number;
    reopenRate: number;
    mediaCoverage: number;
    reproductionCoverage: number;
  };
  statusCounts: Record<AppIssueStatus, number>;
  scopeCounts: Record<AppIssueScope, number>;
  throughput: {
    createdLast7Days: number;
    createdLast30Days: number;
    resolvedLast7Days: number;
    resolvedLast30Days: number;
    createdThisWeek?: number;
    resolvedThisWeek?: number;
    weekStart?: string;
    weekEnd?: string;
    isCurrentWeek?: boolean;
    previousWeek?: string | null;
    nextWeek?: string | null;
  };
  aging: {
    over3Days: number;
    over7Days: number;
    over14Days: number;
    avgOpenAgeDays: number;
  };
  attention: Array<{
    id: string;
    code: string;
    title: string;
    status: AppIssueStatus;
    scope: AppIssueScope;
    reason: string;
    updatedAt: string;
  }>;
  oldestOpen: Array<{
    id: string;
    code: string;
    title: string;
    status: AppIssueStatus;
    scope: AppIssueScope;
    ageDays: number;
    assignee: string | null;
  }>;
  recentResolved: Array<{
    id: string;
    code: string;
    title: string;
    scope: AppIssueScope;
    resolvedAt: string;
  }>;
};

async function fetchReportStats(createdById?: string): Promise<QaReportStats> {
  const mine = createdById ? { createdById } : {};
  const now = Date.now();
  const d7 = daysAgo(7);
  const d30 = daysAgo(30);
  const d3 = daysAgo(3);
  const d14 = daysAgo(14);

  const [
    issues,
    byStatus,
    byScope,
    createdLast7Days,
    createdLast30Days,
    resolvedLast7Days,
    resolvedLast30Days,
    recentResolvedHistory,
  ] = await Promise.all([
    prisma.issue.findMany({
      where: mine,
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
        assignee: { select: { name: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.issue.groupBy({
      by: ["status"],
      where: mine,
      _count: { _all: true },
    }),
    prisma.issue.groupBy({
      by: ["scope"],
      where: mine,
      _count: { _all: true },
    }),
    prisma.issue.count({ where: { ...mine, createdAt: { gte: d7 } } }),
    prisma.issue.count({ where: { ...mine, createdAt: { gte: d30 } } }),
    prisma.issueStatusHistory.count({
      where: {
        toStatus: "RESOLVED",
        createdAt: { gte: d7 },
        ...(createdById ? { issue: mine } : {}),
      },
    }),
    prisma.issueStatusHistory.count({
      where: {
        toStatus: "RESOLVED",
        createdAt: { gte: d30 },
        ...(createdById ? { issue: mine } : {}),
      },
    }),
    prisma.issueStatusHistory.findMany({
      where: {
        toStatus: "RESOLVED",
        ...(createdById ? { issue: mine } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        createdAt: true,
        issue: { select: { id: true, code: true, title: true, scope: true } },
      },
    }),
  ]);

  const statusCounts = Object.fromEntries(
    ISSUE_STATUS_VALUES.map((s) => [s, 0]),
  ) as Record<AppIssueStatus, number>;
  for (const row of byStatus) {
    statusCounts[row.status as AppIssueStatus] = row._count._all;
  }

  const scopeCounts = Object.fromEntries(
    ISSUE_SCOPE_VALUES.map((s) => [s, 0]),
  ) as Record<AppIssueScope, number>;
  for (const row of byScope) {
    scopeCounts[row.scope as AppIssueScope] = row._count._all;
  }

  const reported = issues.length;
  const resolved = statusCounts.RESOLVED;
  const cancelled = statusCounts.CLOSED;
  const reopened = statusCounts.REOPENED;
  const inPipeline = OPEN_PIPELINE.reduce((sum, s) => sum + statusCounts[s], 0);
  const waitingVerification = statusCounts.READY_TO_SHIP;
  const withMedia = issues.filter((i) => i.mediaUrls.length > 0).length;
  const withReproductionSteps = issues.filter(
    (i) => i.reproductionSteps.trim().length > 0,
  ).length;
  const closedOut = resolved + cancelled;

  const openIssues = issues.filter((i) =>
    OPEN_PIPELINE.includes(i.status as AppIssueStatus),
  );
  const openAges = openIssues.map(
    (i) => (now - i.createdAt.getTime()) / (1000 * 60 * 60 * 24),
  );

  const attention: QaReportStats["attention"] = [];
  for (const issue of issues) {
    if (
      issue.status === "READY_TO_SHIP" ||
      issue.status === "SENT_BACK_TO_QA"
    ) {
      attention.push({
        id: issue.id,
        code: issue.code,
        title: issue.title,
        status: issue.status,
        scope: issue.scope,
        reason: "waiting_verification",
        updatedAt: issue.updatedAt.toISOString(),
      });
    } else if (issue.status === "REOPENED") {
      attention.push({
        id: issue.id,
        code: issue.code,
        title: issue.title,
        status: issue.status,
        scope: issue.scope,
        reason: "reopened",
        updatedAt: issue.updatedAt.toISOString(),
      });
    } else if (issue.status === "OPEN" && !issue.assignee) {
      attention.push({
        id: issue.id,
        code: issue.code,
        title: issue.title,
        status: issue.status,
        scope: issue.scope,
        reason: "unassigned",
        updatedAt: issue.updatedAt.toISOString(),
      });
    }
  }

  const oldestOpen = [...openIssues]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .slice(0, 8)
    .map((issue) => ({
      id: issue.id,
      code: issue.code,
      title: issue.title,
      status: issue.status as AppIssueStatus,
      scope: issue.scope as AppIssueScope,
      ageDays: Math.max(
        0,
        Math.floor((now - issue.createdAt.getTime()) / (1000 * 60 * 60 * 24)),
      ),
      assignee: issue.assignee?.name ?? null,
    }));

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      reported,
      inPipeline,
      waitingVerification,
      resolved,
      cancelled,
      reopened,
      withMedia,
      withReproductionSteps,
    },
    rates: {
      resolveRate: closedOut ? resolved / closedOut : 0,
      cancelRate: closedOut ? cancelled / closedOut : 0,
      reopenRate: reported ? reopened / reported : 0,
      mediaCoverage: reported ? withMedia / reported : 0,
      reproductionCoverage: reported ? withReproductionSteps / reported : 0,
    },
    statusCounts,
    scopeCounts,
    throughput: {
      createdLast7Days,
      createdLast30Days,
      resolvedLast7Days,
      resolvedLast30Days,
    },
    aging: {
      over3Days: openIssues.filter((i) => i.createdAt <= d3).length,
      over7Days: openIssues.filter((i) => i.createdAt <= d7).length,
      over14Days: openIssues.filter((i) => i.createdAt <= d14).length,
      avgOpenAgeDays: Math.round(avg(openAges) * 10) / 10,
    },
    attention: attention.slice(0, 10),
    oldestOpen,
    recentResolved: recentResolvedHistory.map((row) => ({
      id: row.issue.id,
      code: row.issue.code,
      title: row.issue.title,
      scope: row.issue.scope as AppIssueScope,
      resolvedAt: row.createdAt.toISOString(),
    })),
  };
}

async function fetchWorkspaceWeekThroughput(weekStart: Date) {
  const now = new Date();
  const currentWeek = mondayWeekStart(now);
  const nextMonday = addWeeks(weekStart, 1);
  const range = { gte: weekStart, lt: nextMonday };

  const [createdThisWeek, resolvedThisWeek, earliestIssue, earliestResolve] =
    await Promise.all([
      prisma.issue.count({ where: { createdAt: range } }),
      prisma.issueStatusHistory.count({
        where: { toStatus: "RESOLVED", createdAt: range },
      }),
      prisma.issue.findFirst({
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
      prisma.issueStatusHistory.findFirst({
        where: { toStatus: "RESOLVED" },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
    ]);

  const earliestTimes = [
    earliestIssue?.createdAt.getTime(),
    earliestResolve?.createdAt.getTime(),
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
      const report = await fetchReportStats();
      const week = await fetchWorkspaceWeekThroughput(weekStart);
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
