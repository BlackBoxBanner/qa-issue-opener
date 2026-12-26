/** Parent backlog planning state derived from sprint membership, child tasks, and legacy status. */

import { ACTIVE_TASK_STATUSES } from "@/lib/pull-task";

export const BACKLOG_PLANNING_VALUES = [
  "unplanned",
  "ready",
  "in_sprint",
  "done",
] as const;
export type BacklogPlanningState = (typeof BACKLOG_PLANNING_VALUES)[number];

export const LEGACY_DONE_ISSUE_STATUSES = ["RESOLVED", "CLOSED"] as const;

export function isLegacyIssueDone(status?: string | null): boolean {
  return (
    status != null &&
    (LEGACY_DONE_ISSUE_STATUSES as readonly string[]).includes(status)
  );
}

export function isIssueNeedsAction(status?: string | null): boolean {
  return !isLegacyIssueDone(status);
}

export function sprintScopedTaskStatuses(
  itemSprintId: string | null | undefined,
  sprintCompletedId: string | null | undefined,
  tasks: ReadonlyArray<{ sprintId: string | null; status: string }>,
): string[] {
  const targetSprintId = itemSprintId ?? sprintCompletedId ?? null;
  if (!targetSprintId) return [];
  return tasks
    .filter((task) => task.sprintId === targetSprintId)
    .map((task) => task.status);
}

export function isParentWorkDone(taskStatuses: readonly string[]): boolean {
  const hasDone = taskStatuses.includes("DONE");
  const hasActive = taskStatuses.some((status) =>
    (ACTIVE_TASK_STATUSES as readonly string[]).includes(status),
  );
  return hasDone && !hasActive;
}

export function countPlannedTasks(
  tasks: ReadonlyArray<{ status: string }>,
): number {
  return tasks.filter((task) => task.status !== "CANCELLED").length;
}

export function backlogPlanningState(input: {
  sprintId: string | null;
  sprintCompletedId?: string | null;
  taskStatuses: readonly string[];
  totalTaskCount?: number;
  status?: string | null;
}): BacklogPlanningState {
  const hasActiveTask = input.taskStatuses.some((status) =>
    (ACTIVE_TASK_STATUSES as readonly string[]).includes(status),
  );
  if (
    isParentWorkDone(input.taskStatuses) ||
    input.sprintCompletedId ||
    (isLegacyIssueDone(input.status) && !hasActiveTask)
  ) {
    return "done";
  }
  if (input.sprintId) return "in_sprint";
  if ((input.totalTaskCount ?? input.taskStatuses.length) > 0) return "ready";
  return "unplanned";
}
