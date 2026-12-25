import type { TranslateFn } from "@/i18n/t";
import type {
  AppIssueScope,
  AppIssueSeverity,
  AppIssueStatus,
  AppRole,
} from "@/lib/types";
import {
  ISSUE_SCOPES,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  formatIssueStatusLabel as formatIssueStatusLabelEn,
  formatScopeLabel as formatScopeLabelEn,
  formatSeverityLabel as formatSeverityLabelEn,
  formatTestCasePlatformLabel as formatTestCasePlatformLabelEn,
  formatTestCasePriorityLabel as formatTestCasePriorityLabelEn,
  formatTestCaseStatusLabel as formatTestCaseStatusLabelEn,
} from "@/lib/types";

export function statusLabel(status: string, t: TranslateFn): string {
  const key = `status.${status}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return formatIssueStatusLabelEn(status);
}

export function testCaseStatusLabel(status: string, t: TranslateFn): string {
  const key = `testCaseStatus.${status}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return formatTestCaseStatusLabelEn(status);
}

export function ticketStatusLabel(status: string, t: TranslateFn): string {
  const key = `ticketStatus.${status}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function ticketTypeLabel(type: string, t: TranslateFn): string {
  const key = `ticketType.${type}_label`;
  const translated = t(key);
  return translated !== key ? translated : type;
}

export function sprintStatusLabel(status: string, t: TranslateFn): string {
  const key = `sprintStatus.${status}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function taskStatusLabel(status: string, t: TranslateFn): string {
  const key = `taskStatus.${status}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function releaseStatusLabel(status: string, t: TranslateFn): string {
  const key = `releaseStatus.${status}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function testCasePriorityLabel(
  priority: string,
  t: TranslateFn,
): string {
  const key = `testCasePriority.${priority}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return formatTestCasePriorityLabelEn(priority);
}

export function testCasePlatformLabel(
  platform: string,
  t: TranslateFn,
): string {
  const key = `testCasePlatform.${platform}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return formatTestCasePlatformLabelEn(platform);
}

export function statusDescription(
  status: AppIssueStatus,
  t: TranslateFn,
): string {
  return t(`status.${status}_description`);
}

export function scopeLabel(scope: string, t: TranslateFn): string {
  const key = `scope.${scope}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return formatScopeLabelEn(scope);
}

export function scopeDescription(scope: AppIssueScope, t: TranslateFn): string {
  return t(`scope.${scope}_description`);
}

export function severityLabel(severity: string, t: TranslateFn): string {
  const key = `severity.${severity}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return formatSeverityLabelEn(severity);
}

export function severityDescription(
  severity: AppIssueSeverity,
  t: TranslateFn,
): string {
  return t(`severity.${severity}_description`);
}

export function roleLabel(role: AppRole | string, t: TranslateFn): string {
  const key = `roles.${role}`;
  const translated = t(key);
  return translated !== key ? translated : role;
}

export function localizedIssueStatuses(t: TranslateFn) {
  return ISSUE_STATUSES.map((s) => ({
    value: s.value,
    label: statusLabel(s.value, t),
    description: statusDescription(s.value, t),
  }));
}

export function localizedIssueScopes(t: TranslateFn) {
  return ISSUE_SCOPES.map((s) => ({
    value: s.value,
    label: scopeLabel(s.value, t),
    description: scopeDescription(s.value, t),
  }));
}

export function localizedIssueSeverities(t: TranslateFn) {
  return ISSUE_SEVERITIES.map((s) => ({
    value: s.value,
    label: severityLabel(s.value, t),
    description: severityDescription(s.value, t),
  }));
}

export function mapApiError(message: string, t: TranslateFn): string {
  const known: Record<string, string> = {
    "Could not update name": "errors.couldNotUpdateName",
    "Could not change password": "errors.couldNotChangePassword",
    "New passwords do not match": "errors.passwordsDoNotMatch",
    "Could not save preferences": "errors.couldNotSavePreferences",
    "Could not create issue": "errors.couldNotCreateIssue",
    "Choose a scope for this issue": "errors.chooseScope",
    "Choose a severity for this issue": "errors.chooseSeverity",
    "Add at least one media URL": "errors.addMediaUrl",
    "Add a short description (at least 10 characters)":
      "errors.descriptionTooShort",
    "Add numbered reproduction steps (at least 10 characters)":
      "errors.reproductionTooShort",
    "Describe the expected result (at least 3 characters)":
      "errors.expectedTooShort",
    "Describe what actually happened (at least 3 characters)":
      "errors.actualTooShort",
    "Reporting effort must be at least 1 minute":
      "errors.reportingEffortRequired",
    "Update failed": "errors.updateFailed",
    "Status update failed": "errors.statusUpdateFailed",
    "Assignee update failed": "errors.assigneeUpdateFailed",
    "Only developers and admins can set severity":
      "errors.onlyDevAdminSeverity",
    "Could not refresh chat": "errors.couldNotRefreshChat",
    "Could not load older messages": "errors.couldNotLoadOlderMessages",
    "Could not send message": "errors.couldNotSendMessage",
    "Could not create user": "errors.couldNotCreateUser",
    "Could not save settings": "errors.couldNotSaveSettings",
    "That key is already managed above": "errors.keyAlreadyManaged",
    "Could not add setting": "errors.couldNotAddSetting",
    "Could not remove setting": "errors.couldNotRemoveSetting",
    "Invalid username or password": "errors.invalidCredentials",
    "Current password is incorrect": "errors.currentPasswordIncorrect",
    "New password must be different": "errors.newPasswordMustDiffer",
    "Username already in use": "errors.usernameInUse",
    "You cannot deactivate your own account": "errors.cannotDeactivateSelf",
    "At least one media URL is required": "errors.mediaUrlRequired",
    "Issue is locked after developer acknowledgment": "errors.issueLocked",
    "Only admins can delete issues": "errors.onlyAdminsCanDeleteIssues",
    "Failed to delete issue": "errors.failedToDeleteIssue",
    "Could not create ticket": "errors.couldNotCreateTicket",
    "Failed to create ticket": "errors.couldNotCreateTicket",
    "You cannot cancel this ticket": "errors.cannotCancelTicket",
    "Only the opener can respond with more info": "errors.onlyOpenerRespond",
    "Only the opener can edit this ticket": "errors.onlyOpenerEditTicket",
    "Ticket is locked after acknowledgement": "errors.ticketLocked",
    "You cannot request more information": "errors.cannotRequestInfo",
    "You cannot acknowledge this ticket": "errors.cannotAcknowledgeTicket",
    "You cannot triage this ticket": "errors.cannotTriageTicket",
    "Ticket not found": "errors.ticketNotFound",
    "Acknowledgement effort must be greater than 0": "errors.effortRequired",
    "Backlog item not found": "errors.backlogItemNotFound",
    "Only PM and admin can edit PBI requirements": "errors.onlyPmAdminPbi",
    "Only PM and admin can reorder the backlog": "errors.onlyPmAdminReorder",
    "Only PM and admin can manage epics": "errors.onlyPmAdminEpics",
    "Only PM and admin can assign epics": "errors.onlyPmAdminEpics",
    "Only PM and admin can create backlog items": "errors.onlyPmAdminPbi",
    "You cannot edit this backlog item": "errors.cannotEditBacklogItem",
    "You cannot edit BUG fields": "errors.cannotEditBugFields",
    "Could not create epic": "errors.failedToCreateEpic",
    "Failed to create epic": "errors.failedToCreateEpic",
    "Only PM and admin can plan sprints": "errors.onlyPmAdminSprints",
    "Sprint not found": "errors.sprintNotFound",
    "Project already has an active sprint": "errors.sprintAlreadyActive",
    "Cannot add items to a closed sprint": "errors.cannotAssignClosedSprint",
    "Cannot remove items from a closed sprint":
      "errors.cannotAssignClosedSprint",
    "Failed to create sprint": "errors.failedToCreateSprint",
    "Failed to save sprint cadence": "errors.failedToSaveSprintCadence",
    "Repeat interval must be at least as long as the sprint":
      "errors.sprintCadenceOverlap",
    "Repeat every must be between 1 and 366 days":
      "errors.sprintCadenceRepeatRange",
    "Start sprint number must be a positive integer":
      "errors.sprintCadenceStartNumber",
    "Choose a planned sprint for unfinished items":
      "errors.choosePlannedSprint",
    "Target sprint not found": "errors.targetSprintNotFound",
    "Unfinished items can only move to a planned sprint":
      "errors.unfinishedNeedPlanned",
    "Cannot move unfinished items onto the closing sprint":
      "errors.cannotMoveToClosingSprint",
    "Backlog item must belong to the same project": "errors.itemWrongProject",
    "Dates can only be changed on a planned sprint": "errors.sprintDatesLocked",
    "Sprint end date must be on or after the start date":
      "errors.sprintEndBeforeStart",
    "No matching sprint items to remove": "errors.noSprintItemsToRemove",
    "Only developers and admins can pull backlog items":
      "errors.onlyDevAdminPull",
    "Backlog item is not in a sprint": "errors.itemNotInSprint",
    "Backlog item must be in the active sprint": "errors.itemNotInActiveSprint",
    "Backlog item already has an active task": "errors.activeTaskExists",
    "You already have an active task on this backlog item":
      "errors.actorTaskExists",
    "Only QA, developers, and admins can create tasks":
      "errors.onlyActorsCreateTask",
    "Only QA, developers, PM, and admins can create tasks":
      "errors.onlyActorsCreateTask",
    "Failed to create task": "errors.failedToCreateTask",
    "Task not found": "errors.taskNotFound",
    "You cannot update this task": "errors.cannotUpdateTask",
    "You cannot delete this task": "errors.cannotDeleteTask",
    "Task can only change while the sprint is active":
      "errors.taskSprintLocked",
    "project or sprint is required": "errors.projectOrSprintRequired",
    "Invalid task status": "errors.invalidTaskStatus",
    "Failed to pull backlog item": "errors.failedToPull",
    "Archived project does not accept new tickets or task changes":
      "errors.archivedProject",
    "Only the task owner or a developer can hand off to QA":
      "errors.onlyOwnerHandoffQa",
    "Only QA and admins can record a QA result": "errors.onlyQaAdminsResult",
    "Task must be in progress before handing off to QA":
      "errors.taskMustBeInProgressHandoff",
    "Task must be in QA before recording a result": "errors.taskMustBeInQa",
    "Linked task not found": "errors.linkedTaskNotFound",
    "Linked backlog item not found": "errors.linkedBacklogItemNotFound",
    "Test case task must belong to the linked backlog item":
      "errors.testCaseTaskMismatch",
    "Only PM and admin can manage releases": "errors.onlyPmAdminReleases",
    "Only developers, PM, and admin can plan release dates":
      "errors.onlyDevPmAdminReleaseDates",
    "Only QA, developers, PM, and admin can pick sprint items":
      "errors.onlyActorsPickSprintItems",
    "Only PM and admin can assign work to a release":
      "errors.onlyPmAdminAssignRelease",
    "Release not found": "errors.releaseNotFound",
    "Failed to create release": "errors.failedToCreateRelease",
    "Cannot assign work to a cancelled release":
      "errors.cancelledReleaseAssign",
    "Work must belong to the same project": "errors.workWrongProject",
    "Shipped work must be traceable to a sprint": "errors.shippedNeedsSprint",
    "Only DONE tasks can be assigned to a release":
      "errors.onlyDoneTasksRelease",
    "PBI needs a DONE task (QA pass) before release assignment":
      "errors.pbiNeedsDoneTask",
    "Backlog item is not complete enough to assign to a release":
      "errors.itemNotCompleteRelease",
    "Choose at least one task or backlog item": "errors.chooseReleaseWork",
    "Selected user is not active": "errors.userNotActive",
    "QA effort is required to record QA result":
      "errors.qaEffortRequiredOnStatus",
    "Developer effort is required before handing off to QA":
      "errors.devEffortRequiredOnHandoff",
    "New tasks cannot start in DONE or FAILED_QA": "errors.newTaskCannotBeDone",
    "Only PLANNED releases can have work unassigned":
      "errors.cannotUnassignShippedRelease",
    "Acknowledgement session exceeded 7 days (10,080 minutes). Release the claim and restart acknowledging.":
      "errors.ackSessionExceeded",
    "Project not found": "errors.projectNotFound",
    "Project key already in use": "errors.projectKeyInUse",
  };
  const key = known[message];
  return key ? t(key) : message;
}
