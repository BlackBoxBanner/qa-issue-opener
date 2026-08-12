import type { TranslateFn } from "@/i18n/t";
import type {
  AppIssueScope,
  AppIssueStatus,
  AppRole,
} from "@/lib/types";
import {
  ISSUE_SCOPES,
  ISSUE_STATUSES,
  formatIssueStatusLabel as formatIssueStatusLabelEn,
  formatScopeLabel as formatScopeLabelEn,
} from "@/lib/types";

export function statusLabel(status: string, t: TranslateFn): string {
  const key = `status.${status}_label`;
  const translated = t(key);
  if (translated !== key) return translated;
  return formatIssueStatusLabelEn(status);
}

export function statusDescription(status: AppIssueStatus, t: TranslateFn): string {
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

export function mapApiError(message: string, t: TranslateFn): string {
  const known: Record<string, string> = {
    "Could not update name": "errors.couldNotUpdateName",
    "Could not change password": "errors.couldNotChangePassword",
    "New passwords do not match": "errors.passwordsDoNotMatch",
    "Could not save preferences": "errors.couldNotSavePreferences",
    "Could not create issue": "errors.couldNotCreateIssue",
    "Choose a scope for this issue": "errors.chooseScope",
    "Add at least one media URL": "errors.addMediaUrl",
    "Update failed": "errors.updateFailed",
    "Status update failed": "errors.statusUpdateFailed",
    "Assignee update failed": "errors.assigneeUpdateFailed",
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
  };
  const key = known[message];
  return key ? t(key) : message;
}
