"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowUpRight, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { applyAppearance } from "@/components/theme-sync";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ApiKeysSection } from "@/features/settings/api-keys-section";
import {
  SaveStateBadge,
  SettingsRow,
  SettingsSection,
  SettingsTabs,
  SettingsToggleRow,
  type SettingsTabOption,
} from "@/features/settings/settings-primitives";
import { applyLocale, useLocale } from "@/i18n/locale-provider";
import {
  localizedIssueScopes,
  localizedIssueStatuses,
  mapApiError,
  roleLabel,
} from "@/i18n/labels";
import type { AppLocale } from "@/i18n/locales";
import {
  buildIssuesHrefFromPreferences,
  NOTIFICATION_TYPE_VALUES,
  preferencesHaveIssueDefaults,
  type DensityPreference,
  type PreferenceNotificationType,
  type ThemePreference,
  type UserPreferences,
} from "@/lib/user-preferences";

const NO_DEFAULT = "__none__";

const SETTINGS_TABS = [
  "general",
  "notifications",
  "defaults",
  "security",
] as const;
type SettingsTabId = (typeof SETTINGS_TABS)[number];

function isSettingsTab(value: string | null): value is SettingsTabId {
  return (
    value !== null && (SETTINGS_TABS as readonly string[]).includes(value)
  );
}

const NOTIFICATION_GROUPS: Array<{
  id: string;
  titleKey: string;
  types: PreferenceNotificationType[];
}> = [
  {
    id: "issues",
    titleKey: "settings.notifGroupIssues",
    types: [
      "ISSUE_CREATED",
      "ISSUE_ACKNOWLEDGED",
      "ISSUE_STATUS_CHANGED",
      "ISSUE_REOPENED",
      "ISSUE_ASSIGNED",
      "CHAT_MESSAGE",
    ],
  },
  {
    id: "tickets",
    titleKey: "settings.notifGroupTickets",
    types: ["TICKET_NEEDS_INFO", "TICKET_ACKNOWLEDGED", "TICKET_TRIAGED"],
  },
  {
    id: "tasks",
    titleKey: "settings.notifGroupTasks",
    types: ["TASK_QA_FAILED", "TASK_QA_PASSED"],
  },
  {
    id: "sprints",
    titleKey: "settings.notifGroupSprints",
    types: ["SPRINT_ASSIGNED"],
  },
];

type ProfileUser = {
  id: string;
  name: string;
  username: string;
  role: string;
};

export function SettingsClient({
  user: initialUser,
  preferences: initialPreferences,
}: {
  user: ProfileUser;
  preferences: UserPreferences;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { update } = useSession();
  const { t, locale, setLocale } = useLocale();

  const initialTabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<SettingsTabId>(
    isSettingsTab(initialTabParam) ? initialTabParam : "general",
  );

  const [user, setUser] = useState(initialUser);
  const [name, setName] = useState(initialUser.name);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [prefSaveState, setPrefSaveState] = useState<
    "idle" | "saving" | "saved"
  >("idle");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profilePending, startProfileTransition] = useTransition();
  const [passwordPending, startPasswordTransition] = useTransition();

  const nameDirty = name.trim() !== user.name;
  const nameValid = name.trim().length >= 2 && name.trim().length <= 80;
  const statuses = localizedIssueStatuses(t);
  const scopes = localizedIssueScopes(t);
  const preferencesRef = useRef(preferences);
  const saveChainRef = useRef(Promise.resolve());
  const savedTimerRef = useRef<number | null>(null);

  const passwordMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;
  const passwordTooShort = newPassword.length > 0 && newPassword.length < 8;
  const canSubmitPassword =
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    confirmPassword.length > 0 &&
    !passwordMismatch;

  const totalNotifCount = NOTIFICATION_TYPE_VALUES.length;
  const enabledNotifCount =
    totalNotifCount - preferences.mutedNotificationTypes.length;
  const hasDefaults = preferencesHaveIssueDefaults(preferences);
  const defaultIssuesHref = buildIssuesHrefFromPreferences(preferences);

  const defaultPreviewChips = useMemo(() => {
    const chips: string[] = [];
    if (preferences.defaultIssueScope === "mine") {
      chips.push(t("settings.myIssues"));
    } else if (preferences.defaultIssueScope === "assigned") {
      chips.push(t("settings.assignedToMe"));
    }
    if (preferences.defaultIssueStatus) {
      const match = statuses.find(
        (s) => s.value === preferences.defaultIssueStatus,
      );
      if (match) chips.push(match.label);
    }
    if (preferences.defaultIssueArea) {
      const match = scopes.find(
        (s) => s.value === preferences.defaultIssueArea,
      );
      if (match) chips.push(match.label);
    }
    return chips;
  }, [preferences, scopes, statuses, t]);

  const tabs: Array<SettingsTabOption<SettingsTabId>> = useMemo(
    () => [
      { id: "general", label: t("settings.tabGeneral") },
      {
        id: "notifications",
        label: t("settings.tabNotifications"),
        badge: `${enabledNotifCount}/${totalNotifCount}`,
      },
      { id: "defaults", label: t("settings.tabDefaults") },
      { id: "security", label: t("settings.tabSecurity") },
    ],
    [enabledNotifCount, t, totalNotifCount],
  );

  useEffect(() => {
    const onAppearance = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          theme?: ThemePreference;
          density?: DensityPreference;
        }>
      ).detail;
      if (!detail) return;
      setPreferences((prev) => {
        const next = {
          ...prev,
          ...(detail.theme ? { theme: detail.theme } : {}),
          ...(detail.density ? { density: detail.density } : {}),
        };
        preferencesRef.current = next;
        return next;
      });
    };
    window.addEventListener("qa-appearance", onAppearance);
    return () => {
      window.removeEventListener("qa-appearance", onAppearance);
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  function onSelectTab(next: SettingsTabId) {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "general") url.searchParams.delete("tab");
      else url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  function onSaveName(e: FormEvent) {
    e.preventDefault();
    if (!nameDirty || !nameValid) return;
    startProfileTransition(async () => {
      try {
        const res = await fetch("/api/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(
            typeof data.error === "string"
              ? mapApiError(data.error, t)
              : t("errors.couldNotUpdateName"),
          );
          return;
        }
        setUser(data.user);
        setName(data.user.name);
        await update({ name: data.user.name });
        router.refresh();
        toast.success(t("toasts.displayNameUpdated"));
      } catch {
        toast.error(t("errors.couldNotUpdateName"));
      }
    });
  }

  function onChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error(t("errors.passwordsDoNotMatch"));
      return;
    }
    startPasswordTransition(async () => {
      try {
        const res = await fetch("/api/me/password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(
            typeof data.error === "string"
              ? mapApiError(data.error, t)
              : t("errors.couldNotChangePassword"),
          );
          return;
        }
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        toast.success(t("toasts.passwordChanged"));
      } catch {
        toast.error(t("errors.couldNotChangePassword"));
      }
    });
  }

  function patchPreferences(patch: Partial<UserPreferences>) {
    const next = { ...preferencesRef.current, ...patch };
    preferencesRef.current = next;
    setPreferences(next);
    setPrefSaveState("saving");
    if (savedTimerRef.current) {
      window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }

    if (patch.theme !== undefined || patch.density !== undefined) {
      applyAppearance(next.theme, next.density);
    }
    if (patch.locale) {
      applyLocale(patch.locale);
      setLocale(patch.locale);
    }

    // Send only the changed fields so concurrent header toggles are not overwritten.
    const patchSnapshot = { ...patch };
    saveChainRef.current = saveChainRef.current
      .catch(() => undefined)
      .then(async () => {
        try {
          const res = await fetch("/api/me", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ preferences: patchSnapshot }),
          });
          if (!res.ok) throw new Error("save failed");
          const data = await res.json();
          preferencesRef.current = {
            ...preferencesRef.current,
            ...data.preferences,
          };
          setPreferences(preferencesRef.current);
          setPrefSaveState("saved");
          savedTimerRef.current = window.setTimeout(() => {
            setPrefSaveState("idle");
          }, 1800);
          router.refresh();
        } catch {
          setPrefSaveState("idle");
          toast.error(t("errors.couldNotSavePreferences"));
          throw new Error("prefs save failed");
        }
      });
  }

  function toggleMute(type: PreferenceNotificationType) {
    const muted = new Set(preferencesRef.current.mutedNotificationTypes);
    if (muted.has(type)) muted.delete(type);
    else muted.add(type);
    patchPreferences({ mutedNotificationTypes: [...muted] });
  }

  function setGroupMuted(
    types: PreferenceNotificationType[],
    mute: boolean,
  ) {
    const muted = new Set(preferencesRef.current.mutedNotificationTypes);
    for (const type of types) {
      if (mute) muted.add(type);
      else muted.delete(type);
    }
    patchPreferences({ mutedNotificationTypes: [...muted] });
  }

  function resetIssueDefaults() {
    patchPreferences({
      defaultIssueScope: "",
      defaultIssueStatus: "",
      defaultIssueArea: "",
    });
  }

  const autoSaveBadge = (
    <SaveStateBadge
      state={prefSaveState}
      savingLabel={t("settings.savingPref")}
      savedLabel={t("settings.savedPref")}
      idleLabel={t("settings.autoSaved")}
    />
  );

  const initials = (user.name || user.username || "?")
    .trim()
    .slice(0, 1)
    .toUpperCase();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <PageHeader
        eyebrow={t("settings.eyebrow")}
        title={t("settings.title")}
        description={t("settings.subtitle")}
        className="border-b-0 pb-0"
      />

      <SettingsTabs
        tabs={tabs}
        value={activeTab}
        onValueChange={onSelectTab}
        ariaLabel={t("settings.tabsAria")}
      />

      {activeTab === "general" ? (
        <div
          role="tabpanel"
          id="settings-panel-general"
          aria-labelledby="settings-tab-general"
          className="space-y-5"
        >
          <form onSubmit={onSaveName}>
            <SettingsSection
              title={t("settings.profileTitle")}
              description={t("settings.profileSubtitle")}
              footer={
                <>
                  <p className="text-[12px] text-[var(--muted)]">
                    {nameDirty ? t("common.unsaved") : ""}
                  </p>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={profilePending || !nameDirty || !nameValid}
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    {profilePending
                      ? t("common.saving")
                      : t("settings.saveName")}
                  </Button>
                </>
              }
            >
              <div className="flex items-center gap-3.5 px-4 py-4 sm:px-5">
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[14px] font-semibold text-[var(--ink)]"
                >
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[14px] font-semibold text-[var(--ink)]">
                      {user.name}
                    </p>
                    <Badge className="bg-[var(--primary-soft)] text-[var(--primary)]">
                      {roleLabel(user.role, t)}
                    </Badge>
                  </div>
                  <p className="font-mono text-[12px] text-[var(--muted)]">
                    @{user.username}
                  </p>
                </div>
              </div>

              <SettingsRow
                label={t("settings.displayName")}
                description={t("settings.displayNameHint")}
                htmlFor="display-name"
                dirty={nameDirty}
                dirtyLabel={t("common.unsaved")}
              >
                <Input
                  id="display-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder={t("settings.displayNamePlaceholder")}
                />
              </SettingsRow>

              <SettingsRow
                label={t("settings.username")}
                description={t("settings.usernameHint")}
              >
                <code className="inline-flex h-[var(--control-h)] items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-[12px] text-[var(--muted)]">
                  {user.username}
                </code>
              </SettingsRow>
            </SettingsSection>
          </form>

          <SettingsSection
            title={t("settings.appearanceTitle")}
            description={t("settings.appearanceSubtitle")}
            aside={autoSaveBadge}
          >
            <SettingsRow label={t("settings.language")}>
              <SegmentedControl
                aria-label={t("settings.language")}
                value={locale}
                onValueChange={(value) =>
                  patchPreferences({ locale: value as AppLocale })
                }
                className="grid w-full grid-cols-2"
              >
                <SegmentedControlItem value="en">
                  {t("settings.languageEn")}
                </SegmentedControlItem>
                <SegmentedControlItem value="th">
                  {t("settings.languageTh")}
                </SegmentedControlItem>
              </SegmentedControl>
            </SettingsRow>

            <SettingsRow label={t("settings.theme")}>
              <SegmentedControl
                aria-label={t("settings.theme")}
                value={preferences.theme}
                onValueChange={(value) =>
                  patchPreferences({ theme: value as ThemePreference })
                }
                className="grid w-full grid-cols-3"
              >
                <SegmentedControlItem value="system">
                  {t("settings.themeSystem")}
                </SegmentedControlItem>
                <SegmentedControlItem value="light">
                  {t("settings.themeLight")}
                </SegmentedControlItem>
                <SegmentedControlItem value="dark">
                  {t("settings.themeDark")}
                </SegmentedControlItem>
              </SegmentedControl>
            </SettingsRow>

            <SettingsRow
              label={t("settings.density")}
              description={t("settings.densityHint")}
            >
              <SegmentedControl
                aria-label={t("settings.density")}
                value={preferences.density}
                onValueChange={(value) =>
                  patchPreferences({ density: value as DensityPreference })
                }
                className="grid w-full grid-cols-2"
              >
                <SegmentedControlItem value="comfortable">
                  {t("settings.densityComfortable")}
                </SegmentedControlItem>
                <SegmentedControlItem value="compact">
                  {t("settings.densityCompact")}
                </SegmentedControlItem>
              </SegmentedControl>
            </SettingsRow>
          </SettingsSection>
        </div>
      ) : null}

      {activeTab === "notifications" ? (
        <div
          role="tabpanel"
          id="settings-panel-notifications"
          aria-labelledby="settings-tab-notifications"
          className="space-y-5"
        >
          <SettingsSection
            title={t("settings.notificationsTitle")}
            description={t("settings.notificationsSubtitle")}
            aside={autoSaveBadge}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <p className="text-[12px] font-medium text-[var(--muted)]">
                {t("settings.notificationsSummary", {
                  enabled: enabledNotifCount,
                  total: totalNotifCount,
                })}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={enabledNotifCount === totalNotifCount}
                  onClick={() => patchPreferences({ mutedNotificationTypes: [] })}
                >
                  {t("settings.enableAll")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={enabledNotifCount === 0}
                  onClick={() =>
                    patchPreferences({
                      mutedNotificationTypes: [...NOTIFICATION_TYPE_VALUES],
                    })
                  }
                >
                  {t("settings.muteAll")}
                </Button>
              </div>
            </div>
          </SettingsSection>

          {NOTIFICATION_GROUPS.map((group) => {
            const enabledInGroup = group.types.filter(
              (type) => !preferences.mutedNotificationTypes.includes(type),
            ).length;
            const allEnabled = enabledInGroup === group.types.length;
            return (
              <SettingsSection
                key={group.id}
                title={t(group.titleKey)}
                aside={
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[var(--muted)]">
                      {enabledInGroup}/{group.types.length}
                    </span>
                    {group.types.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[12px]"
                        onClick={() => setGroupMuted(group.types, allEnabled)}
                      >
                        {allEnabled
                          ? t("settings.muteGroup")
                          : t("settings.enableGroup")}
                      </Button>
                    ) : null}
                  </div>
                }
              >
                {group.types.map((value) => {
                  const label = t(`notifications.type_${value}_label`);
                  const description = t(
                    `notifications.type_${value}_description`,
                  );
                  const muted =
                    preferences.mutedNotificationTypes.includes(value);
                  return (
                    <SettingsToggleRow
                      key={value}
                      label={label}
                      description={description}
                      control={
                        <Switch
                          checked={!muted}
                          onCheckedChange={() => toggleMute(value)}
                          aria-label={
                            muted
                              ? t("settings.unmute", { label })
                              : t("settings.mute", { label })
                          }
                        />
                      }
                    />
                  );
                })}
              </SettingsSection>
            );
          })}
        </div>
      ) : null}

      {activeTab === "defaults" ? (
        <div
          role="tabpanel"
          id="settings-panel-defaults"
          aria-labelledby="settings-tab-defaults"
          className="space-y-5"
        >
          <SettingsSection
            title={t("settings.defaultsTitle")}
            description={t("settings.defaultsSubtitle")}
            aside={autoSaveBadge}
            footer={
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!hasDefaults}
                  onClick={resetIssueDefaults}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("settings.resetDefaults")}
                </Button>
                <Link
                  href={defaultIssuesHref}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  {t("settings.openIssuesWithDefaults")}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            }
          >
            <div className="flex flex-wrap items-center gap-2 bg-[var(--bg)]/50 px-4 py-3 text-[12px] sm:px-5">
              <span className="font-medium text-[var(--muted)]">
                {t("settings.defaultsPreviewLabel")}:
              </span>
              {defaultPreviewChips.length === 0 ? (
                <span className="text-[var(--ink)]">
                  {t("settings.defaultsPreviewAll")}
                </span>
              ) : (
                defaultPreviewChips.map((chip) => (
                  <Badge
                    key={chip}
                    className="border border-[var(--border)] bg-[var(--panel)] font-medium text-[var(--ink)]"
                  >
                    {chip}
                  </Badge>
                ))
              )}
            </div>

            <SettingsRow
              label={t("settings.ownership")}
              htmlFor="default-scope"
            >
              <Select
                value={preferences.defaultIssueScope || NO_DEFAULT}
                onValueChange={(value) =>
                  patchPreferences({
                    defaultIssueScope: (value === NO_DEFAULT
                      ? ""
                      : value) as UserPreferences["defaultIssueScope"],
                  })
                }
              >
                <SelectTrigger id="default-scope">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_DEFAULT}>
                    {t("settings.noDefault")}
                  </SelectItem>
                  <SelectItem value="mine">{t("settings.myIssues")}</SelectItem>
                  <SelectItem value="assigned">
                    {t("settings.assignedToMe")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>

            <SettingsRow label={t("settings.status")} htmlFor="default-status">
              <Select
                value={preferences.defaultIssueStatus || NO_DEFAULT}
                onValueChange={(value) =>
                  patchPreferences({
                    defaultIssueStatus: (value === NO_DEFAULT
                      ? ""
                      : value) as UserPreferences["defaultIssueStatus"],
                  })
                }
              >
                <SelectTrigger id="default-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_DEFAULT}>
                    {t("settings.noDefault")}
                  </SelectItem>
                  {statuses.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingsRow>

            <SettingsRow label={t("settings.area")} htmlFor="default-area">
              <Select
                value={preferences.defaultIssueArea || NO_DEFAULT}
                onValueChange={(value) =>
                  patchPreferences({
                    defaultIssueArea: (value === NO_DEFAULT
                      ? ""
                      : value) as UserPreferences["defaultIssueArea"],
                  })
                }
              >
                <SelectTrigger id="default-area">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_DEFAULT}>
                    {t("settings.noDefault")}
                  </SelectItem>
                  {scopes.map((scope) => (
                    <SelectItem key={scope.value} value={scope.value}>
                      {scope.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingsRow>
          </SettingsSection>
        </div>
      ) : null}

      {activeTab === "security" ? (
        <div
          role="tabpanel"
          id="settings-panel-security"
          aria-labelledby="settings-tab-security"
          className="space-y-5"
        >
          <form onSubmit={onChangePassword}>
            <SettingsSection
              title={t("settings.passwordTitle")}
              description={t("settings.passwordSubtitle")}
              footer={
                <>
                  <p className="text-[12px] text-[var(--muted)]">
                    {passwordMismatch ? (
                      <span
                        role="alert"
                        aria-live="polite"
                        className="text-[var(--danger)]"
                      >
                        {t("settings.passwordMismatchHint")}
                      </span>
                    ) : passwordTooShort ? (
                      t("settings.passwordMinHint")
                    ) : (
                      ""
                    )}
                  </p>
                  <Button
                    type="submit"
                    size="sm"
                    variant="secondary"
                    disabled={passwordPending || !canSubmitPassword}
                  >
                    {passwordPending
                      ? t("common.updating")
                      : t("settings.changePassword")}
                  </Button>
                </>
              }
            >
              <SettingsRow
                label={t("settings.currentPassword")}
                htmlFor="current-password"
              >
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder={t("settings.currentPasswordPlaceholder")}
                />
              </SettingsRow>

              <SettingsRow
                label={t("settings.newPassword")}
                description={t("settings.passwordMinHint")}
                htmlFor="new-password"
              >
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-invalid={passwordTooShort}
                  required
                  minLength={8}
                  placeholder={t("settings.newPasswordPlaceholder")}
                />
              </SettingsRow>

              <SettingsRow
                label={t("settings.confirmPassword")}
                htmlFor="confirm-password"
              >
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={passwordMismatch}
                  required
                  minLength={8}
                  placeholder={t("settings.confirmPasswordPlaceholder")}
                />
              </SettingsRow>
            </SettingsSection>
          </form>

          <ApiKeysSection />
        </div>
      ) : null}
    </div>
  );
}
