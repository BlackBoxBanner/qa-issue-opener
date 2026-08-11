import {
  STATUS_WORKFLOW,
  type AppIssueStatus,
  type AppRole,
} from "@/lib/types";

export type SessionUser = {
  id: string;
  username: string;
  name: string;
  role: AppRole;
};

/** QA can only edit while the issue has not entered the developer workflow. */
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

export function canUpdateStatus(role: AppRole): boolean {
  return role === "DEVELOPER" || role === "ADMIN";
}

export function canReopenIssue(
  role: AppRole,
  status: AppIssueStatus,
  createdById: string,
  userId: string,
): boolean {
  if (role === "ADMIN") return status === "RESOLVED" || status === "CLOSED";
  if (role !== "QA") return false;
  if (createdById !== userId) return false;
  return status === "RESOLVED" || status === "CLOSED";
}

export function canChat(role: AppRole): boolean {
  return role === "QA" || role === "DEVELOPER" || role === "ADMIN";
}

export function canManageUsers(role: AppRole): boolean {
  return role === "ADMIN";
}

export function developerStatusOptions(
  current: AppIssueStatus,
): AppIssueStatus[] {
  return [...STATUS_WORKFLOW[current]];
}

/** Admin can move to any workflow option plus reopen targets when useful. */
export function adminStatusOptions(current: AppIssueStatus): AppIssueStatus[] {
  const base = new Set(STATUS_WORKFLOW[current]);
  if (current === "RESOLVED" || current === "CLOSED") {
    base.add("REOPENED");
  }
  if (current === "READY_TO_SHIP") {
    base.add("CLOSED");
  }
  return [...base];
}
