/** Unified PMS severity (PMS-BL-011). Stored on Ticket and BacklogItem. */
export const WORK_SEVERITY_VALUES = [
  "COSMETIC",
  "LOW",
  "MEDIUM",
  "HIGH",
  "BLOCKER",
] as const;

export type WorkSeverity = (typeof WORK_SEVERITY_VALUES)[number];

/** Legacy Issue.severity values before WorkSeverity. */
export const LEGACY_ISSUE_SEVERITY_VALUES = [
  "BLOCKER",
  "MAJOR",
  "MINOR",
  "COSMETIC",
] as const;

export type LegacyIssueSeverity =
  (typeof LEGACY_ISSUE_SEVERITY_VALUES)[number];

const LEGACY_TO_WORK: Record<LegacyIssueSeverity, WorkSeverity> = {
  COSMETIC: "COSMETIC",
  MINOR: "LOW",
  MAJOR: "MEDIUM",
  BLOCKER: "BLOCKER",
};

const WORK_TO_LEGACY: Record<WorkSeverity, LegacyIssueSeverity> = {
  COSMETIC: "COSMETIC",
  LOW: "MINOR",
  MEDIUM: "MAJOR",
  // HIGH did not exist on Issue; shim readers map it to the closest legacy bucket.
  HIGH: "MAJOR",
  BLOCKER: "BLOCKER",
};

export function isWorkSeverity(value: string): value is WorkSeverity {
  return (WORK_SEVERITY_VALUES as readonly string[]).includes(value);
}

export function isLegacyIssueSeverity(
  value: string,
): value is LegacyIssueSeverity {
  return (LEGACY_ISSUE_SEVERITY_VALUES as readonly string[]).includes(value);
}

/** Map IssueSeverity → WorkSeverity. MINOR→LOW, MAJOR→MEDIUM; HIGH is new. */
export function toWorkSeverity(
  legacy: string | null | undefined,
): WorkSeverity | null {
  if (legacy == null || legacy === "") return null;
  if (isWorkSeverity(legacy)) return legacy;
  if (isLegacyIssueSeverity(legacy)) return LEGACY_TO_WORK[legacy];
  return null;
}

/** Map WorkSeverity → IssueSeverity for read-only Issue shims. */
export function toLegacyIssueSeverity(
  severity: string | null | undefined,
): LegacyIssueSeverity | null {
  if (severity == null || severity === "") return null;
  if (isWorkSeverity(severity)) return WORK_TO_LEGACY[severity];
  if (isLegacyIssueSeverity(severity)) return severity;
  return null;
}
