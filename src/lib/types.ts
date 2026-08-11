export type AppRole = "QA" | "DEVELOPER" | "ADMIN";

export type AppIssueStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "DEPLOY_PENDING"
  | "READY_TO_SHIP"
  | "RESOLVED"
  | "CLOSED"
  | "REOPENED";

export const ISSUE_STATUS_VALUES = [
  "OPEN",
  "IN_PROGRESS",
  "DEPLOY_PENDING",
  "READY_TO_SHIP",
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
    label: "Open",
    description: "Newly reported; waiting for a developer to pick it up.",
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
    description: "Fix is complete and already deployed.",
  },
  {
    value: "RESOLVED",
    label: "Resolved",
    description: "Verified as fixed; ready to close.",
  },
  {
    value: "CLOSED",
    label: "Closed",
    description: "Finished and archived.",
  },
  {
    value: "REOPENED",
    label: "Reopened",
    description: "Previously resolved/closed; needs more work.",
  },
];

/** Allowed next statuses for developers (and the normal admin path). */
export const STATUS_WORKFLOW: Record<AppIssueStatus, AppIssueStatus[]> = {
  OPEN: ["IN_PROGRESS"],
  REOPENED: ["IN_PROGRESS"],
  IN_PROGRESS: ["DEPLOY_PENDING", "READY_TO_SHIP"],
  DEPLOY_PENDING: ["READY_TO_SHIP", "IN_PROGRESS"],
  READY_TO_SHIP: ["RESOLVED", "IN_PROGRESS"],
  RESOLVED: ["CLOSED"],
  CLOSED: [],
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
