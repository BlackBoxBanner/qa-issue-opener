/** QA handoff and result rules (PMS-QA-*, PMS-TSK-004–005). */

import {
  canHandoffToQa,
  canTestTask,
} from "@/lib/permissions";
import {
  canTransitionTask,
  completedAtForStatus,
  resolvePullAction,
  type PullAction,
  type TaskStatus,
} from "@/lib/pull-task";
import type { AppRole } from "@/lib/types";

export const QA_RESULT_VALUES = ["pass", "fail"] as const;
export type QaResult = (typeof QA_RESULT_VALUES)[number];

export class QaLoopError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QaLoopError";
  }
}

export function isQaResult(value: string): value is QaResult {
  return (QA_RESULT_VALUES as readonly string[]).includes(value);
}

/** Handoff is IN_PROGRESS → IN_QA (PMS-QA-002). */
export function qaHandoffStatus(from: TaskStatus): TaskStatus {
  if (from !== "IN_PROGRESS") {
    throw new QaLoopError("Task must be in progress before handing off to QA");
  }
  if (!canTransitionTask(from, "IN_QA")) {
    throw new QaLoopError(`Cannot move task from ${from} to IN_QA`);
  }
  return "IN_QA";
}

/** Pass records DONE; fail records FAILED_QA (PMS-QA-004, PMS-TSK-004). */
export function qaResultStatus(result: QaResult): TaskStatus {
  return result === "pass" ? "DONE" : "FAILED_QA";
}

export function assertCanHandoffToQa(input: {
  role: AppRole;
  ownerId: string | null;
  userId: string;
  from: TaskStatus;
  projectStatus: string;
  sprintState: string;
}): TaskStatus {
  if (input.projectStatus !== "ACTIVE") {
    throw new QaLoopError(
      "Archived project does not accept new tickets or task changes",
    );
  }
  if (input.sprintState !== "ACTIVE") {
    throw new QaLoopError("Task can only change while the sprint is active");
  }
  if (!canHandoffToQa(input.role, input.ownerId, input.userId)) {
    throw new QaLoopError("Only the task owner or a developer can hand off to QA");
  }
  return qaHandoffStatus(input.from);
}

export function assertCanRecordQaResult(input: {
  role: AppRole;
  from: TaskStatus;
  result: QaResult;
  projectStatus: string;
  sprintState: string;
}): TaskStatus {
  if (input.projectStatus !== "ACTIVE") {
    throw new QaLoopError(
      "Archived project does not accept new tickets or task changes",
    );
  }
  if (input.sprintState !== "ACTIVE") {
    throw new QaLoopError("Task can only change while the sprint is active");
  }
  if (!canTestTask(input.role)) {
    throw new QaLoopError("Only QA and admins can record a QA result");
  }
  if (input.from !== "IN_QA" && input.from !== "IN_PROGRESS") {
    throw new QaLoopError("Task must be in QA before recording a result");
  }
  const to = qaResultStatus(input.result);
  if (!canTransitionTask(input.from, to)) {
    throw new QaLoopError(`Cannot move task from ${input.from} to ${to}`);
  }
  return to;
}

/**
 * QA tasks require at least one linked TestCase before recording a pass/fail result.
 * DEV/PM handoff to QA does NOT require a test case.
 */
export function assertQaHasTestCases(
  taskKind: string,
  testCaseCount: number,
): void {
  if (taskKind === "QA" && testCaseCount < 1) {
    throw new QaLoopError(
      "Link at least one test case before recording a QA result",
    );
  }
}

/**
 * Pick the exact DEV task to reopen when QA resends a failure/bug back to development:
 * prefer the direct `sourceTaskId` link so other developers on the same PBI/BUG are untouched.
 */
export function resolveDevTaskTargetId(
  sourceTaskId: string | null | undefined,
  fallbackDevTaskId: string | null | undefined,
): string | null {
  return sourceTaskId ?? fallbackDevTaskId ?? null;
}

/**
 * Fail returns work to the developer via the Phase 5 same-row re-pull:
 * FAILED_QA → IN_PROGRESS (PMS-QA-005, PMS-TSK-004).
 */
export function reopenAfterQaFail(taskId: string): PullAction {
  return resolvePullAction({ id: taskId, status: "FAILED_QA" });
}

export function completedAtForQaResult(
  result: QaResult,
  now = new Date(),
): Date | null {
  return completedAtForStatus(qaResultStatus(result), now);
}

export type TestCaseWorkLinks = {
  issueId?: string | null;
  taskId?: string | null;
  backlogItemId?: string | null;
};

/**
 * Optional links: keep issueId for legacy cases; fill backlogItemId from the
 * task when only taskId is given (PMS-QA-003).
 */
export type BacklogWorkOption = {
  id: string;
  issueId?: string | null;
};

/** Selecting a backlog item links the test case to it (and its migrated Issue, if any). */
export function workLinksFromBacklogOption(
  option: BacklogWorkOption | null,
): { backlogItemId: string | null; issueId: string | null } {
  if (!option) return { backlogItemId: null, issueId: null };
  return {
    backlogItemId: option.id,
    issueId: option.issueId ?? null,
  };
}

export function normalizeTestCaseWorkLinks(
  input: TestCaseWorkLinks,
  taskBacklogItemId?: string | null,
): {
  issueId: string | null | undefined;
  taskId: string | null | undefined;
  backlogItemId: string | null | undefined;
} {
  const issueId = input.issueId;
  const taskId = input.taskId;
  let backlogItemId = input.backlogItemId;
  if (taskId && backlogItemId === undefined && taskBacklogItemId) {
    backlogItemId = taskBacklogItemId;
  }
  return { issueId, taskId, backlogItemId };
}
