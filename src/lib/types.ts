export type AppRole =
  | "QA"
  | "DEVELOPER"
  | "ADMIN"
  | "PM"
  | "MANAGEMENT"
  | "MEMBER";

export const APP_ROLE_VALUES = [
  "QA",
  "DEVELOPER",
  "ADMIN",
  "PM",
  "MANAGEMENT",
  "MEMBER",
] as const satisfies readonly AppRole[];

export type AppIssueStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "DEPLOY_PENDING"
  | "READY_TO_SHIP"
  | "SENT_BACK_TO_QA"
  | "RESOLVED"
  | "CLOSED"
  | "REOPENED";

export const ISSUE_STATUS_VALUES = [
  "OPEN",
  "IN_PROGRESS",
  "DEPLOY_PENDING",
  "READY_TO_SHIP",
  "SENT_BACK_TO_QA",
  "RESOLVED",
  "CLOSED",
  "REOPENED",
] as const satisfies readonly AppIssueStatus[];

export const ISSUE_STATUSES: Array<{
  value: AppIssueStatus;
  label: string;
  description: string;
}> = [
  {
    value: "OPEN",
    label: "Backlog",
    description: "Reported by QA; waiting to be picked up or cancelled.",
  },
  {
    value: "IN_PROGRESS",
    label: "In Progress",
    description: "A developer is actively fixing or implementing.",
  },
  {
    value: "DEPLOY_PENDING",
    label: "Deploy Pending",
    description: "Fix is ready, but not deployed yet.",
  },
  {
    value: "READY_TO_SHIP",
    label: "Ready to Ship",
    description: "Fix is deployed; waiting for QA verification.",
  },
  {
    value: "SENT_BACK_TO_QA",
    label: "Send back to QA",
    description: "Developer asked QA to recheck the issue.",
  },
  {
    value: "RESOLVED",
    label: "Resolved",
    description: "QA verified the fix. Done.",
  },
  {
    value: "CLOSED",
    label: "Cancel",
    description: "Cancelled; can be re-opened later.",
  },
  {
    value: "REOPENED",
    label: "Re-open",
    description: "Returned for more work after cancel or QA rejection.",
  },
];

/**
 * Role-based next statuses.
 * OPEN = Backlog, CLOSED = Cancel, REOPENED = Re-open.
 * ADMIN uses the union of QA + DEVELOPER maps.
 */
export const DEV_STATUS_TRANSITIONS: Partial<
  Record<AppIssueStatus, AppIssueStatus[]>
> = {
  OPEN: ["IN_PROGRESS", "CLOSED"],
  IN_PROGRESS: ["DEPLOY_PENDING", "SENT_BACK_TO_QA", "CLOSED", "OPEN"],
  DEPLOY_PENDING: ["READY_TO_SHIP", "SENT_BACK_TO_QA", "CLOSED", "OPEN"],
  SENT_BACK_TO_QA: ["IN_PROGRESS", "CLOSED", "OPEN"],
  REOPENED: ["IN_PROGRESS", "SENT_BACK_TO_QA", "CLOSED"],
  CLOSED: ["REOPENED"],
};

export const QA_STATUS_TRANSITIONS: Partial<
  Record<AppIssueStatus, AppIssueStatus[]>
> = {
  OPEN: ["CLOSED"],
  READY_TO_SHIP: ["REOPENED", "RESOLVED", "CLOSED"],
  SENT_BACK_TO_QA: ["REOPENED", "RESOLVED", "CLOSED"],
  CLOSED: ["REOPENED"],
};

/** @deprecated Prefer role-specific maps; kept for any generic fallbacks. */
export const STATUS_WORKFLOW: Record<AppIssueStatus, AppIssueStatus[]> = {
  OPEN: ["IN_PROGRESS", "CLOSED"],
  REOPENED: ["IN_PROGRESS", "SENT_BACK_TO_QA", "CLOSED"],
  IN_PROGRESS: ["DEPLOY_PENDING", "SENT_BACK_TO_QA", "CLOSED", "OPEN"],
  DEPLOY_PENDING: ["READY_TO_SHIP", "SENT_BACK_TO_QA", "CLOSED", "OPEN"],
  READY_TO_SHIP: ["REOPENED", "RESOLVED", "CLOSED"],
  SENT_BACK_TO_QA: ["REOPENED", "RESOLVED", "CLOSED", "IN_PROGRESS", "OPEN"],
  RESOLVED: [],
  CLOSED: ["REOPENED"],
};

export function getStatusMeta(status: AppIssueStatus) {
  return ISSUE_STATUSES.find((s) => s.value === status);
}

export function formatIssueStatusLabel(status: string): string {
  return (
    ISSUE_STATUSES.find((s) => s.value === status)?.label ??
    status
      .toLowerCase()
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

export type AppIssueScope =
  | "BACKEND"
  | "STOREFRONT"
  | "VENDOR"
  | "ADMIN"
  | "OTHER";

export const ISSUE_SCOPE_VALUES = [
  "BACKEND",
  "STOREFRONT",
  "VENDOR",
  "ADMIN",
  "OTHER",
] as const satisfies readonly AppIssueScope[];

export function isIssueScope(value: string): value is AppIssueScope {
  return (ISSUE_SCOPE_VALUES as readonly string[]).includes(value);
}

export const ISSUE_SCOPES: Array<{
  value: AppIssueScope;
  label: string;
  description: string;
}> = [
  {
    value: "BACKEND",
    label: "Backend",
    description: "APIs, services, database, and background jobs",
  },
  {
    value: "STOREFRONT",
    label: "Storefront",
    description: "Customer-facing web or app UI and checkout",
  },
  {
    value: "VENDOR",
    label: "Vendor",
    description: "Vendor portal, supplier tools, and integrations",
  },
  {
    value: "ADMIN",
    label: "Admin",
    description: "Internal admin panels and operations tooling",
  },
  {
    value: "OTHER",
    label: "Other",
    description: "Cross-cutting or anything that doesn’t fit above",
  },
];

export function formatScopeLabel(scope: string): string {
  return ISSUE_SCOPES.find((s) => s.value === scope)?.label ?? scope;
}

export type AppIssueSeverity = "BLOCKER" | "MAJOR" | "MINOR" | "COSMETIC";

export const ISSUE_SEVERITY_VALUES = [
  "BLOCKER",
  "MAJOR",
  "MINOR",
  "COSMETIC",
] as const satisfies readonly AppIssueSeverity[];

export function isIssueSeverity(value: string): value is AppIssueSeverity {
  return (ISSUE_SEVERITY_VALUES as readonly string[]).includes(value);
}

export const ISSUE_SEVERITIES: Array<{
  value: AppIssueSeverity;
  label: string;
  description: string;
}> = [
  {
    value: "BLOCKER",
    label: "Blocker",
    description: "Stops the flow; no workaround",
  },
  {
    value: "MAJOR",
    label: "Major",
    description: "Core path is wrong; workaround is painful",
  },
  {
    value: "MINOR",
    label: "Minor",
    description: "Wrong, but a reasonable workaround exists",
  },
  {
    value: "COSMETIC",
    label: "Cosmetic",
    description: "Looks wrong; behavior is otherwise fine",
  },
];

export function formatSeverityLabel(severity: string): string {
  return ISSUE_SEVERITIES.find((s) => s.value === severity)?.label ?? severity;
}

export type AppTestCaseStatus =
  | "NOT_RUN"
  | "PASS"
  | "WARNING"
  | "FAIL"
  | "SKIP"
  | "BLOCKED";

export const TEST_CASE_STATUS_VALUES = [
  "NOT_RUN",
  "PASS",
  "WARNING",
  "FAIL",
  "SKIP",
  "BLOCKED",
] as const satisfies readonly AppTestCaseStatus[];

export const TEST_CASE_STATUSES: Array<{
  value: AppTestCaseStatus;
  label: string;
}> = [
  { value: "NOT_RUN", label: "Not run" },
  { value: "PASS", label: "Pass" },
  { value: "WARNING", label: "Warning" },
  { value: "FAIL", label: "Fail" },
  { value: "SKIP", label: "Skip" },
  { value: "BLOCKED", label: "Blocked" },
];

export function formatTestCaseStatusLabel(status: string): string {
  return (
    TEST_CASE_STATUSES.find((s) => s.value === status)?.label ??
    status
      .toLowerCase()
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

export type AppTestCasePriority = "HIGH" | "MEDIUM" | "LOW";

export const TEST_CASE_PRIORITY_VALUES = [
  "HIGH",
  "MEDIUM",
  "LOW",
] as const satisfies readonly AppTestCasePriority[];

export const TEST_CASE_PRIORITIES: Array<{
  value: AppTestCasePriority;
  label: string;
}> = [
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

export function formatTestCasePriorityLabel(priority: string): string {
  return (
    TEST_CASE_PRIORITIES.find((p) => p.value === priority)?.label ?? priority
  );
}

export type AppTestCasePlatform = "ALL" | "DESKTOP" | "MOBILE";

export const TEST_CASE_PLATFORM_VALUES = [
  "ALL",
  "DESKTOP",
  "MOBILE",
] as const satisfies readonly AppTestCasePlatform[];

export const TEST_CASE_PLATFORMS: Array<{
  value: AppTestCasePlatform;
  label: string;
}> = [
  { value: "ALL", label: "All" },
  { value: "DESKTOP", label: "Desktop" },
  { value: "MOBILE", label: "Mobile" },
];

export function formatTestCasePlatformLabel(platform: string): string {
  return (
    TEST_CASE_PLATFORMS.find((p) => p.value === platform)?.label ?? platform
  );
}
