import {
  ISSUE_SCOPE_VALUES,
  ISSUE_STATUS_VALUES,
  type AppIssueScope,
  type AppIssueStatus,
} from "@/lib/types";
import { workspaceProjectWhere } from "@/lib/workspace";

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
    sprintId: string | null;
    sprintCompletedId: string | null;
    taskStatuses: string[];
  }>;
  oldestOpen: Array<{
    id: string;
    code: string;
    title: string;
    status: AppIssueStatus;
    scope: AppIssueScope;
    ageDays: number;
    assignee: string | null;
    sprintId: string | null;
    sprintCompletedId: string | null;
    taskStatuses: string[];
  }>;
  recentResolved: Array<{
    id: string;
    code: string;
    title: string;
    scope: AppIssueScope;
    resolvedAt: string;
  }>;
};

export const OPEN_PIPELINE_STATUSES: AppIssueStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "DEPLOY_PENDING",
  "READY_TO_SHIP",
  "SENT_BACK_TO_QA",
  "REOPENED",
];

export type QaReportItemRow = {
  id: string;
  code: string;
  title: string;
  status: string;
  scope: string | null;
  mediaUrls: string[];
  reproductionSteps: string;
  createdAt: Date;
  updatedAt: Date;
  assignee: { name: string } | null;
  sprintId?: string | null;
  sprintCompletedId?: string | null;
  taskStatuses?: string[];
};

export type QaReportResolvedRow = {
  id: string;
  code: string;
  title: string;
  scope: string | null;
  resolvedAt: Date;
};

/** Workspace backlog items (PMS-RPT / QA `/report` and PM `/progress`). */
export function backlogReportWorkspaceWhere(workspaceId: string) {
  return workspaceProjectWhere(workspaceId);
}

/**
 * QA “mine”: items the user created, or tickets they opened that were
 * triaged onto the backlog.
 */
export function backlogReportMineWhere(workspaceId: string, userId: string) {
  return {
    AND: [
      workspaceProjectWhere(workspaceId),
      {
        OR: [
          { createdById: userId },
          { ticket: { is: { openedById: userId } } },
        ],
      },
    ],
  };
}

/** Resolved throughput uses current RESOLVED status + updatedAt (no item history). */
export function resolvedBacklogWhere(range: { gte: Date; lt?: Date }) {
  return {
    status: "RESOLVED" as const,
    updatedAt: range.lt
      ? { gte: range.gte, lt: range.lt }
      : { gte: range.gte },
  };
}

export function emptyScopeCounts(): Record<AppIssueScope, number> {
  return Object.fromEntries(ISSUE_SCOPE_VALUES.map((scope) => [scope, 0])) as Record<
    AppIssueScope,
    number
  >;
}

export function fillScopeCounts(
  rows: Array<{ scope: string | null; _count: { _all: number } }>,
): Record<AppIssueScope, number> {
  const counts = emptyScopeCounts();
  for (const row of rows) {
    if (row.scope && row.scope in counts) {
      counts[row.scope as AppIssueScope] = row._count._all;
    }
  }
  return counts;
}

export function emptyStatusCounts(): Record<AppIssueStatus, number> {
  return Object.fromEntries(ISSUE_STATUS_VALUES.map((status) => [status, 0])) as Record<
    AppIssueStatus,
    number
  >;
}

export function fillReportStatusCounts(
  rows: Array<{ status: string; _count: { _all: number } }>,
): Record<AppIssueStatus, number> {
  const counts = emptyStatusCounts();
  for (const row of rows) {
    if (row.status in counts) {
      counts[row.status as AppIssueStatus] = row._count._all;
    }
  }
  return counts;
}

function asStatus(value: string): AppIssueStatus {
  return value as AppIssueStatus;
}

function asScope(value: string | null): AppIssueScope {
  if (value && (ISSUE_SCOPE_VALUES as readonly string[]).includes(value)) {
    return value as AppIssueScope;
  }
  return "OTHER";
}

function avg(nums: number[]) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function buildQaReportFromItems(input: {
  items: QaReportItemRow[];
  statusCounts: Record<AppIssueStatus, number>;
  scopeCounts: Record<AppIssueScope, number>;
  createdLast7Days: number;
  createdLast30Days: number;
  resolvedLast7Days: number;
  resolvedLast30Days: number;
  recentResolved: QaReportResolvedRow[];
  now?: Date;
}): QaReportStats {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const d7 = new Date(nowMs - 7 * 24 * 60 * 60 * 1000);
  const d3 = new Date(nowMs - 3 * 24 * 60 * 60 * 1000);
  const d14 = new Date(nowMs - 14 * 24 * 60 * 60 * 1000);

  const reported = input.items.length;
  const resolved = input.statusCounts.RESOLVED;
  const cancelled = input.statusCounts.CLOSED;
  const reopened = input.statusCounts.REOPENED;
  const inPipeline = OPEN_PIPELINE_STATUSES.reduce(
    (sum, status) => sum + input.statusCounts[status],
    0,
  );
  const waitingVerification = input.statusCounts.READY_TO_SHIP;
  const withMedia = input.items.filter((item) => item.mediaUrls.length > 0).length;
  const withReproductionSteps = input.items.filter(
    (item) => item.reproductionSteps.trim().length > 0,
  ).length;
  const closedOut = resolved + cancelled;

  const openItems = input.items.filter((item) =>
    OPEN_PIPELINE_STATUSES.includes(asStatus(item.status)),
  );
  const openAges = openItems.map(
    (item) => (nowMs - item.createdAt.getTime()) / (1000 * 60 * 60 * 24),
  );

  const attention: QaReportStats["attention"] = [];
  for (const item of input.items) {
    const status = asStatus(item.status);
    if (status === "READY_TO_SHIP" || status === "SENT_BACK_TO_QA") {
      attention.push({
        id: item.id,
        code: item.code,
        title: item.title,
        status,
        scope: asScope(item.scope),
        reason: "waiting_verification",
        updatedAt: item.updatedAt.toISOString(),
        sprintId: item.sprintId ?? null,
        sprintCompletedId: item.sprintCompletedId ?? null,
        taskStatuses: item.taskStatuses ?? [],
      });
    } else if (status === "REOPENED") {
      attention.push({
        id: item.id,
        code: item.code,
        title: item.title,
        status,
        scope: asScope(item.scope),
        reason: "reopened",
        updatedAt: item.updatedAt.toISOString(),
        sprintId: item.sprintId ?? null,
        sprintCompletedId: item.sprintCompletedId ?? null,
        taskStatuses: item.taskStatuses ?? [],
      });
    } else if (status === "OPEN" && !item.assignee) {
      attention.push({
        id: item.id,
        code: item.code,
        title: item.title,
        status,
        scope: asScope(item.scope),
        reason: "unassigned",
        updatedAt: item.updatedAt.toISOString(),
        sprintId: item.sprintId ?? null,
        sprintCompletedId: item.sprintCompletedId ?? null,
        taskStatuses: item.taskStatuses ?? [],
      });
    }
  }

  const oldestOpen = [...openItems]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .slice(0, 8)
    .map((item) => ({
      id: item.id,
      code: item.code,
      title: item.title,
      status: asStatus(item.status),
      scope: asScope(item.scope),
      ageDays: Math.max(
        0,
        Math.floor((nowMs - item.createdAt.getTime()) / (1000 * 60 * 60 * 24)),
      ),
      assignee: item.assignee?.name ?? null,
      sprintId: item.sprintId ?? null,
      sprintCompletedId: item.sprintCompletedId ?? null,
      taskStatuses: item.taskStatuses ?? [],
    }));

  return {
    generatedAt: now.toISOString(),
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
    statusCounts: input.statusCounts,
    scopeCounts: input.scopeCounts,
    throughput: {
      createdLast7Days: input.createdLast7Days,
      createdLast30Days: input.createdLast30Days,
      resolvedLast7Days: input.resolvedLast7Days,
      resolvedLast30Days: input.resolvedLast30Days,
    },
    aging: {
      over3Days: openItems.filter((item) => item.createdAt <= d3).length,
      over7Days: openItems.filter((item) => item.createdAt <= d7).length,
      over14Days: openItems.filter((item) => item.createdAt <= d14).length,
      avgOpenAgeDays: Math.round(avg(openAges) * 10) / 10,
    },
    attention: attention.slice(0, 10),
    oldestOpen,
    recentResolved: input.recentResolved.map((row) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      scope: asScope(row.scope),
      resolvedAt: row.resolvedAt.toISOString(),
    })),
  };
}
