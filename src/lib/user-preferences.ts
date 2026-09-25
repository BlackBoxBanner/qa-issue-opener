import {
  ISSUE_SCOPE_VALUES,
  ISSUE_STATUS_VALUES,
  type AppIssueScope,
  type AppIssueStatus,
} from "@/lib/types";

export const THEME_VALUES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_VALUES)[number];

export const DENSITY_VALUES = ["comfortable", "compact"] as const;
export type DensityPreference = (typeof DENSITY_VALUES)[number];

export const LOCALE_VALUES = ["en", "th"] as const;
export type LocalePreference = (typeof LOCALE_VALUES)[number];

export const NOTIFICATION_TYPE_VALUES = [
  "ISSUE_CREATED",
  "ISSUE_ACKNOWLEDGED",
  "ISSUE_STATUS_CHANGED",
  "ISSUE_REOPENED",
  "ISSUE_ASSIGNED",
  "CHAT_MESSAGE",
  "FEATURE_REQUEST_CREATED",
  "FEATURE_REQUEST_STATUS_CHANGED",
] as const;

export type PreferenceNotificationType =
  (typeof NOTIFICATION_TYPE_VALUES)[number];

export const NOTIFICATION_TYPE_OPTIONS: Array<{
  value: PreferenceNotificationType;
  label: string;
  description: string;
}> = [
  {
    value: "ISSUE_CREATED",
    label: "New issues",
    description: "When a QA tester opens a new issue",
  },
  {
    value: "ISSUE_ACKNOWLEDGED",
    label: "Acknowledged",
    description: "When a developer picks up your issue",
  },
  {
    value: "ISSUE_STATUS_CHANGED",
    label: "Status changes",
    description: "When an issue moves to a new status",
  },
  {
    value: "ISSUE_REOPENED",
    label: "Re-opened",
    description: "When a cancelled or ready-to-ship issue is re-opened",
  },
  {
    value: "ISSUE_ASSIGNED",
    label: "Assignments",
    description: "When an issue is assigned to you",
  },
  {
    value: "CHAT_MESSAGE",
    label: "Chat messages",
    description: "When someone posts on an issue you follow",
  },
  {
    value: "FEATURE_REQUEST_CREATED",
    label: "New feature requests",
    description: "When a developer asks QA to test a feature",
  },
  {
    value: "FEATURE_REQUEST_STATUS_CHANGED",
    label: "Feature request status",
    description: "When a feature request changes status",
  },
];

export type UserPreferences = {
  theme: ThemePreference;
  density: DensityPreference;
  locale: LocalePreference;
  defaultIssueScope: "" | "mine" | "assigned";
  defaultIssueStatus: "" | AppIssueStatus;
  defaultIssueArea: "" | AppIssueScope;
  mutedNotificationTypes: PreferenceNotificationType[];
};

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: "system",
  density: "comfortable",
  locale: "en",
  defaultIssueScope: "",
  defaultIssueStatus: "",
  defaultIssueArea: "",
  mutedNotificationTypes: [],
};

function isTheme(value: string): value is ThemePreference {
  return (THEME_VALUES as readonly string[]).includes(value);
}

function isDensity(value: string): value is DensityPreference {
  return (DENSITY_VALUES as readonly string[]).includes(value);
}

function isLocale(value: string): value is LocalePreference {
  return (LOCALE_VALUES as readonly string[]).includes(value);
}

function isIssueOwnership(value: string): value is "" | "mine" | "assigned" {
  return value === "" || value === "mine" || value === "assigned";
}

function isStatusOrEmpty(value: string): value is "" | AppIssueStatus {
  return (
    value === "" ||
    (ISSUE_STATUS_VALUES as readonly string[]).includes(value)
  );
}

function isAreaOrEmpty(value: string): value is "" | AppIssueScope {
  return (
    value === "" || (ISSUE_SCOPE_VALUES as readonly string[]).includes(value)
  );
}

export function normalizePreferences(raw: {
  theme: string;
  density: string;
  locale?: string;
  defaultIssueScope: string;
  defaultIssueStatus: string;
  defaultIssueArea: string;
  mutedNotificationTypes: string[];
}): UserPreferences {
  const knownTypes = new Set<string>(NOTIFICATION_TYPE_VALUES);
  return {
    theme: isTheme(raw.theme) ? raw.theme : DEFAULT_USER_PREFERENCES.theme,
    density: isDensity(raw.density)
      ? raw.density
      : DEFAULT_USER_PREFERENCES.density,
    locale:
      raw.locale && isLocale(raw.locale)
        ? raw.locale
        : DEFAULT_USER_PREFERENCES.locale,
    defaultIssueScope: isIssueOwnership(raw.defaultIssueScope)
      ? raw.defaultIssueScope
      : "",
    defaultIssueStatus: isStatusOrEmpty(raw.defaultIssueStatus)
      ? raw.defaultIssueStatus
      : "",
    defaultIssueArea: isAreaOrEmpty(raw.defaultIssueArea)
      ? raw.defaultIssueArea
      : "",
    mutedNotificationTypes: raw.mutedNotificationTypes.filter(
      (t): t is PreferenceNotificationType => knownTypes.has(t),
    ),
  };
}

export function preferencesHaveIssueDefaults(prefs: UserPreferences) {
  return Boolean(
    prefs.defaultIssueScope ||
      prefs.defaultIssueStatus ||
      prefs.defaultIssueArea,
  );
}

export function buildIssuesHrefFromPreferences(prefs: UserPreferences) {
  const params = new URLSearchParams();
  if (prefs.defaultIssueScope) params.set("scope", prefs.defaultIssueScope);
  if (prefs.defaultIssueStatus) params.set("status", prefs.defaultIssueStatus);
  if (prefs.defaultIssueArea) params.set("area", prefs.defaultIssueArea);
  const qs = params.toString();
  return qs ? `/issues?${qs}` : "/issues?all=1";
}
