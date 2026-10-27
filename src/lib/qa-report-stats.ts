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
  "REOPENED",
];

function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function avg(nums: number[]) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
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
  };
  aging: {
    over3Days: number;
    over7Days: number;
    over14Days: number;
    avgOpenAgeDays: number;
  };
  attention: Array<{
    id: string;
    title: string;
    status: AppIssueStatus;
    scope: AppIssueScope;
    reason: string;
    updatedAt: string;
  }>;
  oldestOpen: Array<{
    id: string;
    title: string;
    status: AppIssueStatus;
    scope: AppIssueScope;
    ageDays: number;
    assignee: string | null;
  }>;
  recentResolved: Array<{
    id: string;
    title: string;
    scope: AppIssueScope;
    resolvedAt: string;
  }>;
};

async function fetchReportStats(
  createdById?: string,
): Promise<QaReportStats> {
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
        issue: { select: { id: true, title: true, scope: true } },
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
    if (issue.status === "READY_TO_SHIP") {
      attention.push({
        id: issue.id,
        title: issue.title,
        status: issue.status,
        scope: issue.scope,
        reason: "waiting_verification",
        updatedAt: issue.updatedAt.toISOString(),
      });
    } else if (issue.status === "REOPENED") {
      attention.push({
        id: issue.id,
        title: issue.title,
        status: issue.status,
        scope: issue.scope,
        reason: "reopened",
        updatedAt: issue.updatedAt.toISOString(),
      });
    } else if (issue.status === "OPEN" && !issue.assignee) {
      attention.push({
        id: issue.id,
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
      title: row.issue.title,
      scope: row.issue.scope as AppIssueScope,
      resolvedAt: row.createdAt.toISOString(),
    })),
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
export function getWorkspaceProgressStats() {
  return unstable_cache(
    () => fetchReportStats(),
    ["workspace-progress-stats"],
    {
      revalidate: 30,
      tags: ["qa-report-stats", "dashboard-stats", "workspace-progress-stats"],
    },
  )();
}
