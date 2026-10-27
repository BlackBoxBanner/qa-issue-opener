"use client";

import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { KeyRound, Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import { applyAppearance } from "@/components/theme-sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { applyLocale, useLocale } from "@/i18n/locale-provider";
import {
  localizedIssueScopes,
  localizedIssueStatuses,
  mapApiError,
  roleLabel,
} from "@/i18n/labels";
import type { AppLocale } from "@/i18n/locales";
import {
  NOTIFICATION_TYPE_VALUES,
  type DensityPreference,
  type ThemePreference,
  type UserPreferences,
  type PreferenceNotificationType,
} from "@/lib/user-preferences";
import { ApiKeysSection } from "@/app/(app)/settings/api-keys-section";

const NO_DEFAULT = "__none__";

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
  const { update } = useSession();
  const { t, locale, setLocale } = useLocale();
  const [user, setUser] = useState(initialUser);
  const [name, setName] = useState(initialUser.name);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, startTransition] = useTransition();

  const nameDirty = name.trim() !== user.name;
  const statuses = localizedIssueStatuses(t);
  const scopes = localizedIssueScopes(t);
  const preferencesRef = useRef(preferences);
  const saveChainRef = useRef(Promise.resolve());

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
    return () => window.removeEventListener("qa-appearance", onAppearance);
  }, []);

  function onSaveName(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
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
    startTransition(async () => {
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
          router.refresh();
        } catch {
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

  return (
    <div className="w-full space-y-6">
      <PageHeader
        eyebrow={t("settings.eyebrow")}
        title={t("settings.title")}
        description={t("settings.subtitle")}
      />

      <section className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("settings.profileTitle")}
            </h2>
          </div>
        </div>
        <form onSubmit={onSaveName} className="grid gap-4 px-5 py-5">
          <div className="space-y-2">
            <Label htmlFor="display-name">{t("settings.displayName")}</Label>
            <Input
              id="display-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={80}
              placeholder={t("settings.displayNamePlaceholder")}
            />
            <p className="text-xs text-[var(--muted)]">
              {t("common.usernameRoleMeta", {
                username: user.username,
                role: roleLabel(user.role, t),
              })}
            </p>
          </div>
          <div>
            <Button
              type="submit"
              disabled={pending || !nameDirty}
            >
              <Save className="h-4 w-4" />
              {t("settings.saveName")}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("settings.passwordTitle")}
            </h2>
          </div>
        </div>
        <form onSubmit={onChangePassword} className="grid gap-4 px-5 py-5 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="current-password">
              {t("settings.currentPassword")}
            </Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              placeholder={t("settings.currentPasswordPlaceholder")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password">{t("settings.newPassword")}</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              placeholder={t("settings.newPasswordPlaceholder")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">
              {t("settings.confirmPassword")}
            </Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              placeholder={t("settings.confirmPasswordPlaceholder")}
            />
          </div>
          <div className="md:col-span-3">
            <Button type="submit" variant="secondary" disabled={pending}>
              {t("settings.changePassword")}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("settings.notificationsTitle")}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("settings.notificationsSubtitle")}
          </p>
        </div>
        <div className="divide-y divide-[var(--border)]">
          {NOTIFICATION_TYPE_VALUES.map((value) => {
            const label = t(`notifications.type_${value}_label`);
            const description = t(`notifications.type_${value}_description`);
            const muted = preferences.mutedNotificationTypes.includes(value);
            return (
              <div
                key={value}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--ink)]">
                    {label}
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--muted)]">
                    {description}
                  </p>
                </div>
                <Switch
                  checked={!muted}
                  onCheckedChange={() => toggleMute(value)}
                  aria-label={
                    muted
                      ? t("settings.unmute", { label })
                      : t("settings.mute", { label })
                  }
                />
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("settings.appearanceTitle")}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("settings.appearanceSubtitle")}
          </p>
        </div>
        <div className="grid gap-5 px-5 py-5 md:grid-cols-3">
          <div className="space-y-2">
            <Label id="language-label">{t("settings.language")}</Label>
            <SegmentedControl
              aria-labelledby="language-label"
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
          </div>
          <div className="space-y-2">
            <Label id="theme-label">{t("settings.theme")}</Label>
            <SegmentedControl
              aria-labelledby="theme-label"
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
          </div>
          <div className="space-y-2">
            <Label id="density-label">{t("settings.density")}</Label>
            <SegmentedControl
              aria-labelledby="density-label"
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
            <p className="text-xs text-[var(--muted)]">
              {t("settings.densityHint")}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("settings.defaultsTitle")}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("settings.defaultsSubtitle")}
          </p>
        </div>
        <div className="grid gap-4 px-5 py-5 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="default-scope">{t("settings.ownership")}</Label>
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
          </div>
          <div className="space-y-2">
            <Label htmlFor="default-status">{t("settings.status")}</Label>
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
          </div>
          <div className="space-y-2">
            <Label htmlFor="default-area">{t("settings.area")}</Label>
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
          </div>
        </div>
      </section>

      <ApiKeysSection />
    </div>
  );
}
