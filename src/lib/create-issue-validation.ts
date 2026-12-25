import { isWorkSeverity } from "@/lib/severity";

/** Minimum lengths for a usable BUG on the master backlog (PMS-BL-006). */
export const BUG_BACKLOG_MIN_LENGTHS = {
  description: 10,
  reproductionSteps: 10,
  expectedResult: 3,
  actualResult: 3,
} as const;

export type BugBacklogFieldError =
  | "chooseScope"
  | "addMediaUrl"
  | "chooseSeverity"
  | "descriptionTooShort"
  | "reproductionTooShort"
  | "expectedTooShort"
  | "actualTooShort"
  | "reportingEffortRequired";

export const BUG_BACKLOG_FIELD_ERROR_MESSAGES: Record<
  BugBacklogFieldError,
  string
> = {
  chooseScope: "Choose a scope for this issue",
  chooseSeverity: "Choose a severity for this issue",
  addMediaUrl: "Add at least one media URL",
  descriptionTooShort: "Add a short description (at least 10 characters)",
  reproductionTooShort:
    "Add numbered reproduction steps (at least 10 characters)",
  expectedTooShort: "Describe the expected result (at least 3 characters)",
  actualTooShort: "Describe what actually happened (at least 3 characters)",
  reportingEffortRequired: "Reporting effort must be at least 1 minute",
};

export function createBugBacklogFieldError(input: {
  scope: string;
  description: string;
  reproductionSteps: string;
  expectedResult: string;
  actualResult: string;
  severity: string | null | undefined;
  mediaCount: number;
  requireMedia: boolean;
  reportingEffortMinutes?: number | null;
  requireReportingEffort?: boolean;
}): BugBacklogFieldError | null {
  if (!input.scope.trim()) return "chooseScope";
  if (!input.severity || !isWorkSeverity(input.severity)) {
    return "chooseSeverity";
  }
  if (input.requireMedia && input.mediaCount === 0) return "addMediaUrl";
  if (input.description.trim().length < BUG_BACKLOG_MIN_LENGTHS.description) {
    return "descriptionTooShort";
  }
  if (
    input.reproductionSteps.trim().length <
    BUG_BACKLOG_MIN_LENGTHS.reproductionSteps
  ) {
    return "reproductionTooShort";
  }
  if (
    input.expectedResult.trim().length < BUG_BACKLOG_MIN_LENGTHS.expectedResult
  ) {
    return "expectedTooShort";
  }
  if (input.actualResult.trim().length < BUG_BACKLOG_MIN_LENGTHS.actualResult) {
    return "actualTooShort";
  }
  if (input.requireReportingEffort) {
    const minutes = input.reportingEffortMinutes;
    if (
      minutes == null ||
      !Number.isFinite(minutes) ||
      minutes < 1 ||
      !Number.isInteger(minutes)
    ) {
      return "reportingEffortRequired";
    }
  }
  return null;
}

/** @deprecated Use createBugBacklogFieldError for BUG backlog create. */
export function createIssueFieldError(input: {
  scope: string;
  mediaCount: number;
  requireMedia: boolean;
}): "chooseScope" | "addMediaUrl" | null {
  if (!input.scope) return "chooseScope";
  if (input.requireMedia && input.mediaCount === 0) return "addMediaUrl";
  return null;
}
