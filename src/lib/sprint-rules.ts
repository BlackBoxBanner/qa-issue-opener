/** Sprint planning rules (PMS-SPR-001, PMS-SPR-003, PMS-SPR-005, PMS-SPR-006). */

import { isParentWorkDone } from "@/lib/backlog-progress";

export const SPRINT_STATE_VALUES = ["PLANNED", "ACTIVE", "CLOSED"] as const;
export type SprintState = (typeof SPRINT_STATE_VALUES)[number];

export const SPRINT_TRANSITIONS: Record<SprintState, readonly SprintState[]> = {
  PLANNED: ["ACTIVE", "CLOSED"],
  ACTIVE: ["CLOSED"],
  CLOSED: [],
};

export class SprintRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SprintRuleError";
  }
}

export function isSprintState(value: string): value is SprintState {
  return (SPRINT_STATE_VALUES as readonly string[]).includes(value);
}

export function nextSprintStates(from: SprintState): SprintState[] {
  return [...(SPRINT_TRANSITIONS[from] ?? [])];
}

export function canTransitionSprint(
  from: SprintState,
  to: SprintState,
): boolean {
  return nextSprintStates(from).includes(to);
}

export function assertSprintTransition(
  from: SprintState,
  to: SprintState,
): void {
  if (!canTransitionSprint(from, to)) {
    throw new SprintRuleError(`Cannot move sprint from ${from} to ${to}`);
  }
}

export function canAssignItemsToSprint(state: SprintState): boolean {
  return state === "PLANNED" || state === "ACTIVE";
}

export function hasActiveSprintConflict(
  existingActiveSprintId: string | null,
  sprintIdToActivate: string,
): boolean {
  return (
    existingActiveSprintId != null &&
    existingActiveSprintId !== sprintIdToActivate
  );
}

export function assertCanActivateSprint(
  existingActiveSprintId: string | null,
  sprintIdToActivate: string,
): void {
  if (hasActiveSprintConflict(existingActiveSprintId, sprintIdToActivate)) {
    throw new SprintRuleError("Project already has an active sprint");
  }
}

/** Completed through the sprint from child tasks. Cancelled-only work is unfinished. */
export function isSprintWorkComplete(taskStatuses: readonly string[]): boolean {
  return isParentWorkDone(taskStatuses);
}

export type UnfinishedDisposition =
  | { kind: "backlog" }
  | { kind: "planned_sprint"; targetSprintId: string };

export type CloseSprintItemPatch = {
  id: string;
  sprintId: string | null;
  sprintCompletedId: string | null;
};

export function closeSprintItemPatches(
  items: Array<{ id: string; taskStatuses: readonly string[] }>,
  closedSprintId: string,
  unfinished: UnfinishedDisposition,
): CloseSprintItemPatch[] {
  return items.map((item) => {
    if (isSprintWorkComplete(item.taskStatuses)) {
      return {
        id: item.id,
        sprintId: closedSprintId,
        sprintCompletedId: closedSprintId,
      };
    }
    if (unfinished.kind === "backlog") {
      return { id: item.id, sprintId: null, sprintCompletedId: null };
    }
    return {
      id: item.id,
      sprintId: unfinished.targetSprintId,
      sprintCompletedId: null,
    };
  });
}

export type CloseTargetSprint = {
  id: string;
  state: SprintState;
  projectId: string;
};

export function assertCloseDisposition(
  unfinished: UnfinishedDisposition,
  target: CloseTargetSprint | null,
  closingProjectId: string,
  closingSprintId: string,
): void {
  if (unfinished.kind === "backlog") return;
  if (!unfinished.targetSprintId) {
    throw new SprintRuleError("Choose a planned sprint for unfinished items");
  }
  if (!target || target.id !== unfinished.targetSprintId) {
    throw new SprintRuleError("Target sprint not found");
  }
  if (target.projectId !== closingProjectId) {
    throw new SprintRuleError("Target sprint must belong to the same project");
  }
  if (target.state !== "PLANNED") {
    throw new SprintRuleError(
      "Unfinished items can only move to a planned sprint",
    );
  }
  if (unfinished.targetSprintId === closingSprintId) {
    throw new SprintRuleError(
      "Cannot move unfinished items onto the closing sprint",
    );
  }
}
