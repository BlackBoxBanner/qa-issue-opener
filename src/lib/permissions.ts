import {
  DEV_STATUS_TRANSITIONS,
  QA_STATUS_TRANSITIONS,
  type AppFeatureRequestStatus,
  type AppIssueStatus,
  type AppRole,
} from "@/lib/types";

export type SessionUser = {
  id: string;
  username: string;
  name: string;
  role: AppRole;
};

/** QA can edit while the issue is still in backlog / re-open (pre–in-progress). */
export function canEditIssue(
  role: AppRole,
  status: AppIssueStatus,
  createdById: string,
  userId: string,
): boolean {
  if (role === "ADMIN") return true;
  if (role !== "QA") return false;
  if (createdById !== userId) return false;
  return status === "OPEN" || status === "REOPENED";
}

export function canCreateIssue(role: AppRole): boolean {
  return role === "QA";
}

export function canAcceptIssue(role: AppRole): boolean {
  return role === "DEVELOPER" || role === "ADMIN";
}

/** Assign / reassign without a status change. */
export function canAssignIssue(role: AppRole): boolean {
  return role === "DEVELOPER" || role === "ADMIN";
}

/** Severity is triaged by developers/admins, not by QA on create. */
export function canEditSeverity(role: AppRole): boolean {
  return role === "DEVELOPER" || role === "ADMIN";
}

/** Copy the report as an AI coding-agent prompt. */
export function canCopyAgentPrompt(role: AppRole): boolean {
  return role === "DEVELOPER" || role === "ADMIN";
}

/** @deprecated Use canAssignIssue / statusOptionsFor. */
export function canUpdateStatus(role: AppRole): boolean {
  return canAssignIssue(role);
}

export function canChat(role: AppRole): boolean {
  return role === "QA" || role === "DEVELOPER" || role === "ADMIN";
}

export function canManageUsers(role: AppRole): boolean {
  return role === "ADMIN";
}

export function canDeleteIssue(role: AppRole): boolean {
  return role === "ADMIN";
}

function uniqueStatuses(values: AppIssueStatus[]): AppIssueStatus[] {
  return [...new Set(values)];
}

/**
 * Allowed next statuses for this actor.
 * QA Cancel from Backlog is limited to the reporter (ADMIN bypasses).
 */
export function statusOptionsFor(
  role: AppRole,
  current: AppIssueStatus,
  createdById: string,
  userId: string,
): AppIssueStatus[] {
  if (role === "ADMIN") {
    return uniqueStatuses([
      ...(DEV_STATUS_TRANSITIONS[current] ?? []),
      ...(QA_STATUS_TRANSITIONS[current] ?? []),
    ]);
  }

  if (role === "DEVELOPER") {
    return [...(DEV_STATUS_TRANSITIONS[current] ?? [])];
  }

  if (role === "QA") {
    const options = [...(QA_STATUS_TRANSITIONS[current] ?? [])];
    if (current === "OPEN" && createdById !== userId) {
      return options.filter((s) => s !== "CLOSED");
    }
    return options;
  }

  return [];
}

export function canTransitionTo(
  role: AppRole,
  current: AppIssueStatus,
  next: AppIssueStatus,
  createdById: string,
  userId: string,
): boolean {
  return statusOptionsFor(role, current, createdById, userId).includes(next);
}

/** True when the user has any status move available on this issue. */
export function canChangeIssueStatus(
  role: AppRole,
  current: AppIssueStatus,
  createdById: string,
  userId: string,
): boolean {
  return statusOptionsFor(role, current, createdById, userId).length > 0;
}

/** @deprecated Use statusOptionsFor. */
export function developerStatusOptions(
  current: AppIssueStatus,
): AppIssueStatus[] {
  return [...(DEV_STATUS_TRANSITIONS[current] ?? [])];
}

/** @deprecated Use statusOptionsFor. */
export function adminStatusOptions(current: AppIssueStatus): AppIssueStatus[] {
  return uniqueStatuses([
    ...(DEV_STATUS_TRANSITIONS[current] ?? []),
    ...(QA_STATUS_TRANSITIONS[current] ?? []),
  ]);
}

/** @deprecated Re-open is a normal transition via statusOptionsFor. */
export function canReopenIssue(
  role: AppRole,
  status: AppIssueStatus,
  createdById: string,
  userId: string,
): boolean {
  return canTransitionTo(role, status, "REOPENED", createdById, userId);
}

export function canViewFeatureRequests(role: AppRole): boolean {
  return role !== "PM";
}

export function canCreateFeatureRequest(role: AppRole): boolean {
  return role === "DEVELOPER" || role === "ADMIN";
}

export function canStartFeatureRequest(role: AppRole): boolean {
  return role === "QA" || role === "ADMIN";
}

export function canCompleteFeatureRequest(role: AppRole): boolean {
  return role === "QA" || role === "ADMIN";
}

export function canMarkFeatureRequestFailed(role: AppRole): boolean {
  return role === "QA" || role === "ADMIN";
}

export function canCancelFeatureRequest(
  role: AppRole,
  createdById: string,
  userId: string,
): boolean {
  if (role === "ADMIN" || role === "QA") return true;
  return createdById === userId;
}

export type FeatureRequestAction = "start" | "complete" | "fail" | "cancel";

export function featureRequestActionsFor(
  role: AppRole,
  status: AppFeatureRequestStatus,
  createdById: string,
  userId: string,
): FeatureRequestAction[] {
  const actions: FeatureRequestAction[] = [];
  if (status === "OPEN" && canStartFeatureRequest(role)) {
    actions.push("start");
  }
  if (status === "IN_TESTING" && canCompleteFeatureRequest(role)) {
    actions.push("complete");
  }
  if (status === "IN_TESTING" && canMarkFeatureRequestFailed(role)) {
    actions.push("fail");
  }
  if (
    status !== "DONE" &&
    status !== "CANCELLED" &&
    canCancelFeatureRequest(role, createdById, userId)
  ) {
    actions.push("cancel");
  }
  return actions;
}
