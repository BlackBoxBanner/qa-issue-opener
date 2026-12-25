import { ISSUE_STATUS_VALUES } from "@/lib/types";
import { workspaceProjectWhere } from "@/lib/workspace";

const OVERDUE_ITEM_STATUSES = ["RESOLVED", "CLOSED"] as const;
const OVERDUE_TASK_STATUSES = ["DONE", "CANCELLED"] as const;
const OPEN_UNASSIGNED_STATUSES = ["OPEN", "REOPENED"] as const;

/** Backlog items in the current workspace (PMS-WS-003). */
export function backlogWorkspaceWhere(workspaceId: string) {
  return workspaceProjectWhere(workspaceId);
}

export function openUnassignedBacklogWhere(workspaceId: string) {
  return {
    ...workspaceProjectWhere(workspaceId),
    assigneeId: null as null,
    status: { in: [...OPEN_UNASSIGNED_STATUSES] },
  };
}

/**
 * Overdue work: linked Issue due date (migrated BUG) or an active task
 * whose end date is in the past.
 */
export function overdueBacklogWhere(workspaceId: string, today: Date) {
  return {
    ...workspaceProjectWhere(workspaceId),
    status: { notIn: [...OVERDUE_ITEM_STATUSES] },
    OR: [
      { issue: { is: { dueDate: { lt: today } } } },
      {
        tasks: {
          some: {
            endDate: { lt: today },
            status: { notIn: [...OVERDUE_TASK_STATUSES] },
          },
        },
      },
    ],
  };
}

export function emptyIssueStatusCounts(): Record<string, number> {
  return Object.fromEntries(
    ISSUE_STATUS_VALUES.map((status) => [status, 0]),
  );
}

export function fillStatusCounts(
  rows: Array<{ status: string; _count: { _all: number } }>,
): Record<string, number> {
  const counts = emptyIssueStatusCounts();
  for (const row of rows) {
    counts[row.status] = row._count._all;
  }
  return counts;
}
