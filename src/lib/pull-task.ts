/** Pull-to-task rules (PMS-TSK-*, PMS-BRD-*). */

import {
  canPullBacklogItem,
  canUpdateTask,
  type SessionUser,
} from "@/lib/permissions";
import type { AppRole } from "@/lib/types";

export const TASK_STATUS_VALUES = [
  "TODO",
  "IN_PROGRESS",
  "IN_QA",
  "FAILED_QA",
  "DONE",
  "CANCELLED",
] as const;

export type TaskStatus = (typeof TASK_STATUS_VALUES)[number];

/** Board columns are task statuses only — never issue/backlog statuses. */
export const BOARD_TASK_STATUSES: readonly TaskStatus[] = TASK_STATUS_VALUES;

export const ACTIVE_TASK_STATUSES: readonly TaskStatus[] = [
  "TODO",
  "IN_PROGRESS",
  "IN_QA",
  "FAILED_QA",
];

export const TASK_TRANSITIONS: Record<TaskStatus, readonly TaskStatus[]> = {
  TODO: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["TODO", "IN_QA", "DONE", "FAILED_QA", "CANCELLED"],
  IN_QA: ["IN_PROGRESS", "FAILED_QA", "DONE"],
  FAILED_QA: ["IN_PROGRESS", "CANCELLED"],
  DONE: [],
  CANCELLED: ["TODO"],
};

/** Owner developers cannot apply QA pass/fail; that is Phase 6. */
const OWNER_BLOCKED_STATUSES: ReadonlySet<TaskStatus> = new Set([
  "DONE",
  "FAILED_QA",
]);

export class PullTaskError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PullTaskError";
  }
}

export function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUS_VALUES as readonly string[]).includes(value);
}

export function isActiveTaskStatus(status: TaskStatus): boolean {
  return (ACTIVE_TASK_STATUSES as readonly TaskStatus[]).includes(status);
}

export function nextTaskStatuses(from: TaskStatus): TaskStatus[] {
  return [...(TASK_TRANSITIONS[from] ?? [])];
}

export function canTransitionTask(from: TaskStatus, to: TaskStatus): boolean {
  return nextTaskStatuses(from).includes(to);
}

export function assertTaskTransition(from: TaskStatus, to: TaskStatus): void {
  if (!canTransitionTask(from, to)) {
    throw new PullTaskError(`Cannot move task from ${from} to ${to}`);
  }
}

/** Completion date is set only when the task reaches DONE (PMS-TSK-005). */
export function completedAtForStatus(
  to: TaskStatus,
  now = new Date(),
): Date | null {
  return to === "DONE" ? now : null;
}

export type PullAction =
  | { action: "create" }
  | { action: "reopen"; taskId: string };

export type ActiveTaskRef = {
  id: string;
  status: TaskStatus;
};

export function resolvePullAction(
  activeTask: ActiveTaskRef | null,
): PullAction {
  if (!activeTask || !isActiveTaskStatus(activeTask.status)) {
    return { action: "create" };
  }
  if (activeTask.status === "FAILED_QA") {
    return { action: "reopen", taskId: activeTask.id };
  }
  throw new PullTaskError("You already have an active task on this backlog item");
}

export function assertCanPull(input: {
  role: AppRole;
  projectStatus: string;
  itemSprintId: string | null;
  sprintState: string | null;
  activeTask: ActiveTaskRef | null;
}): PullAction {
  if (!canPullBacklogItem(input.role)) {
    throw new PullTaskError("Only developers and admins can pull backlog items");
  }
  if (input.projectStatus !== "ACTIVE") {
    throw new PullTaskError(
      "Archived project does not accept new tickets or task changes",
    );
  }
  if (!input.itemSprintId) {
    throw new PullTaskError("Backlog item is not in a sprint");
  }
  if (input.sprintState !== "ACTIVE") {
    throw new PullTaskError("Backlog item must be in the active sprint");
  }
  return resolvePullAction(input.activeTask);
}

export function taskStatusOptionsFor(
  role: AppRole,
  current: TaskStatus,
  ownerId: string | null,
  userId: string,
): TaskStatus[] {
  const next = nextTaskStatuses(current);
  if (role === "ADMIN") return next;
  if (ownerId != null && ownerId === userId) {
    return next.filter((status) => !OWNER_BLOCKED_STATUSES.has(status));
  }
  return [];
}

export function canChangeTaskStatus(
  role: AppRole,
  current: TaskStatus,
  next: TaskStatus,
  ownerId: string | null,
  userId: string,
): boolean {
  return taskStatusOptionsFor(role, current, ownerId, userId).includes(next);
}

export function assertCanChangeTaskStatus(input: {
  role: AppRole;
  ownerId: string | null;
  userId: string;
  from: TaskStatus;
  to: TaskStatus;
  projectStatus: string;
  sprintState: string;
}): void {
  if (input.projectStatus !== "ACTIVE") {
    throw new PullTaskError(
      "Archived project does not accept new tickets or task changes",
    );
  }
  if (input.sprintState !== "ACTIVE") {
    throw new PullTaskError("Task can only change while the sprint is active");
  }
  if (!canChangeTaskStatus(input.role, input.from, input.to, input.ownerId, input.userId)) {
    throw new PullTaskError(`Cannot move task from ${input.from} to ${input.to}`);
  }
}

export function assertCanUpdateTaskFields(
  user: Pick<SessionUser, "id" | "role">,
  ownerId: string | null,
  projectStatus: string,
): void {
  if (projectStatus !== "ACTIVE") {
    throw new PullTaskError(
      "Archived project does not accept new tickets or task changes",
    );
  }
  if (!canUpdateTask(user.role, ownerId, user.id)) {
    throw new PullTaskError("You cannot update this task");
  }
}
