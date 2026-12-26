/** Per-actor task create rules and sheet-template defaults. */

import { canCreateBacklogTask, type SessionUser } from "@/lib/permissions";
import {
  isActiveTaskStatus,
  isTaskStatus,
  PullTaskError,
  type TaskStatus,
} from "@/lib/pull-task";
import type { AppRole } from "@/lib/types";

export const TASK_KIND_VALUES = ["DEV", "QA", "PM"] as const;
export type TaskKind = (typeof TASK_KIND_VALUES)[number];

export function isTaskKind(value: string): value is TaskKind {
  return (TASK_KIND_VALUES as readonly string[]).includes(value);
}

export function taskKindForRole(role: AppRole): TaskKind {
  if (role === "QA") return "QA";
  if (role === "PM") return "PM";
  return "DEV";
}

/** PBI DEV/PM tasks spawn an unassigned QA task; no test case required to hand off. */
export function canCreateUnassignedQaTask(backlogItemKind: string): boolean {
  return backlogItemKind === "PBI";
}

/** BUG created by QA routes back directly to the bug owner; no test case required to hand off. */
export function canSendBackToBugOwner(input: {
  backlogItemKind: string;
  createdByRole?: string | null;
  createdById?: string | null;
}): boolean {
  return (
    input.backlogItemKind === "BUG" &&
    Boolean(input.createdById) &&
    input.createdByRole === "QA"
  );
}

export type CreateTaskAction =
  | { action: "create" }
  | { action: "reopen"; taskId: string };

export type ActorTaskRef = {
  id: string;
  status: TaskStatus;
};

export function resolveCreateTaskAction(
  actorTask: ActorTaskRef | null,
): CreateTaskAction {
  if (!actorTask || !isActiveTaskStatus(actorTask.status)) {
    return { action: "create" };
  }
  if (actorTask.status === "FAILED_QA") {
    return { action: "reopen", taskId: actorTask.id };
  }
  throw new PullTaskError(
    "You already have an active task on this backlog item",
  );
}

export function assertCanCreateTaskBase(input: {
  role: AppRole;
  projectStatus: string;
  sprintState: string | null;
}): void {
  if (!canCreateBacklogTask(input.role)) {
    throw new PullTaskError(
      "Only QA, developers, PM, and admins can create tasks",
    );
  }
  if (input.projectStatus !== "ACTIVE") {
    throw new PullTaskError(
      "Archived project does not accept new tickets or task changes",
    );
  }
  if (input.sprintState === "CLOSED") {
    throw new PullTaskError("Cannot create tasks in a closed sprint");
  }
}

export function assertCanCreateTask(input: {
  role: AppRole;
  projectStatus: string;
  itemSprintId: string | null;
  sprintState: string | null;
  actorTask: ActorTaskRef | null;
}): CreateTaskAction {
  assertCanCreateTaskBase(input);
  return resolveCreateTaskAction(input.actorTask);
}

export type BacklogTaskSource = {
  title: string;
  description: string;
  userStory?: string;
  functionalRequirements?: string;
  reproductionSteps?: string;
  expectedResult?: string;
  actualResult?: string;
};

/** Copy parent BPI text onto the task so the actor row can stand alone. */
export function defaultTaskDetails(item: BacklogTaskSource): string {
  const parts = [
    item.description,
    item.userStory,
    item.functionalRequirements,
    item.reproductionSteps,
    item.expectedResult,
    item.actualResult,
  ]
    .map((value) => value?.trim() ?? "")
    .filter((value) => value.length > 0);
  if (parts.length > 0) return parts.join("\n\n");
  return item.title.trim();
}

export function defaultTaskTitle(kind: TaskKind, role?: AppRole): string {
  if (kind === "QA") return "ทดสอบ";
  if (kind === "PM" || role === "PM") return "วางแผน";
  return "พัฒนา";
}

/** Visible identity is work type; older rows may still store `{work} · {parent title}`. */
export function visibleTaskTitle(
  title: string | null | undefined,
  parentTitle: string | null | undefined,
  fallback: string,
): string {
  const trimmed = title?.trim() ?? "";
  const parentTrimmed = parentTitle?.trim() ?? "";
  if (!trimmed || trimmed === parentTrimmed) return fallback;
  const suffix = ` · ${parentTrimmed}`;
  if (
    parentTrimmed &&
    trimmed.endsWith(suffix) &&
    trimmed.length > suffix.length
  ) {
    return trimmed.slice(0, -suffix.length);
  }
  return trimmed;
}

export function actorMayCreateTask(user: Pick<SessionUser, "role">): boolean {
  return canCreateBacklogTask(user.role);
}

/** Happy-path start: developers begin in progress; QA work begins in QA. */
export function defaultTaskStatus(kind: TaskKind): TaskStatus {
  return kind === "QA" ? "IN_QA" : "IN_PROGRESS";
}

export function resolveCreateTaskStatus(
  kind: TaskKind,
  requested?: string | null,
): TaskStatus {
  if (requested == null || requested === "") {
    return defaultTaskStatus(kind);
  }
  if (!isTaskStatus(requested)) {
    throw new PullTaskError("Invalid task status");
  }
  return requested;
}

/** Finishing development sends the task to QA (PMS-QA-002). */
export function nextStatusAfterDevComplete(from: TaskStatus): TaskStatus {
  if (from !== "IN_PROGRESS" && from !== "TODO") {
    throw new PullTaskError("Task must be in progress before marking it done");
  }
  return "IN_QA";
}
