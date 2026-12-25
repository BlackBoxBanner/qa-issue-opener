/** Parent backlog planning state derived from sprint membership and child tasks. */

import { ACTIVE_TASK_STATUSES } from "@/lib/pull-task";

export const BACKLOG_PLANNING_VALUES = [
  "unplanned",
  "in_sprint",
  "done",
] as const;
export type BacklogPlanningState = (typeof BACKLOG_PLANNING_VALUES)[number];

export function sprintScopedTaskStatuses(
  itemSprintId: string | null | undefined,
  sprintCompletedId: string | null | undefined,
  tasks: ReadonlyArray<{ sprintId: string; status: string }>,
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

export function backlogPlanningState(input: {
  sprintId: string | null;
  sprintCompletedId?: string | null;
  taskStatuses: readonly string[];
}): BacklogPlanningState {
  if (isParentWorkDone(input.taskStatuses) || input.sprintCompletedId) {
    return "done";
  }
  if (input.sprintId) return "in_sprint";
  return "unplanned";
}
