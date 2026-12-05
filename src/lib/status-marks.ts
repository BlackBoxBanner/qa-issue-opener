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
};

export function markColor(
  kind: "issue" | "testCase",
  status: string,
): string {
  const table = kind === "testCase" ? TEST_CASE_MARK : ISSUE_MARK;
  return table[status] ?? "var(--mark-open)";
}
