export const ISSUE_MARK: Record<string, string> = {
  OPEN: "var(--mark-open)",
  IN_PROGRESS: "var(--mark-progress)",
  DEPLOY_PENDING: "var(--mark-deploy)",
  READY_TO_SHIP: "var(--mark-ready)",
  SENT_BACK_TO_QA: "var(--mark-sent)",
  RESOLVED: "var(--mark-resolved)",
  CLOSED: "var(--mark-closed)",
  REOPENED: "var(--mark-reopened)",
};

export const TEST_CASE_MARK: Record<string, string> = {
  NOT_RUN: "var(--mark-open)",
  PASS: "var(--mark-resolved)",
  WARNING: "var(--mark-sent)",
  FAIL: "var(--mark-reopened)",
  SKIP: "var(--mark-closed)",
  BLOCKED: "var(--mark-blocker)",
};

export const SEVERITY_MARK: Record<string, string> = {
  BLOCKER: "var(--mark-blocker)",
  MAJOR: "var(--mark-major)",
  MINOR: "var(--mark-minor)",
  COSMETIC: "var(--mark-cosmetic)",
  LOW: "var(--mark-minor)",
  MEDIUM: "var(--mark-major)",
  HIGH: "var(--mark-reopened)",
};

export const TICKET_MARK: Record<string, string> = {
  OPEN: "var(--mark-open)",
  NEEDS_INFO: "var(--mark-sent)",
  ACKNOWLEDGING: "var(--mark-deploy)",
  ACKNOWLEDGED: "var(--mark-progress)",
  TRIAGED: "var(--mark-deploy)",
  SENT_TO_BACKLOG: "var(--mark-resolved)",
  CANCELLED: "var(--mark-closed)",
};

export const SPRINT_MARK: Record<string, string> = {
  PLANNED: "var(--mark-open)",
  ACTIVE: "var(--mark-progress)",
  CLOSED: "var(--mark-resolved)",
};

export const TASK_MARK: Record<string, string> = {
  TODO: "var(--mark-open)",
  IN_PROGRESS: "var(--mark-progress)",
  IN_QA: "var(--mark-sent)",
  FAILED_QA: "var(--mark-reopened)",
  DONE: "var(--mark-resolved)",
  CANCELLED: "var(--mark-closed)",
};

export const RELEASE_MARK: Record<string, string> = {
  PLANNED: "var(--mark-open)",
  SHIPPED: "var(--mark-resolved)",
  CANCELLED: "var(--mark-closed)",
};

export function markColor(
  kind: "issue" | "testCase" | "ticket" | "sprint" | "task" | "release",
  status: string,
): string {
  const table =
    kind === "testCase"
      ? TEST_CASE_MARK
      : kind === "ticket"
        ? TICKET_MARK
        : kind === "sprint"
          ? SPRINT_MARK
          : kind === "task"
            ? TASK_MARK
            : kind === "release"
              ? RELEASE_MARK
        : ISSUE_MARK;
  return table[status] ?? "var(--mark-open)";
}
