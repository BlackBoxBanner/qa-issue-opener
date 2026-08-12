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
import { cn } from "@/lib/utils";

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

  // Keep settings form in sync when header toggles change locale/theme.
  useEffect(() => {
    setPreferences((prev) =>
      prev.locale === locale ? prev : { ...prev, locale },
    );
  }, [locale]);

  useEffect(() => {
    const onAppearance = (e: Event) => {
      const detail = (
        e as CustomEvent<{ theme?: ThemePreference; density?: DensityPreference }>
      ).detail;
      if (!detail) return;
      setPreferences((prev) => ({
        ...prev,
        ...(detail.theme ? { theme: detail.theme } : {}),
        ...(detail.density ? { density: detail.density } : {}),
      }));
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

  const preferencesRef = useRef(preferences);
  const saveChainRef = useRef(Promise.resolve());

  preferencesRef.current = preferences;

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
    <div className="space-y-8">
      <section className="space-y-1">
        <p className="text-sm font-medium text-[var(--accent)]">
          {t("settings.eyebrow")}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          {t("settings.title")}
        </h1>
        <p className="text-sm text-[var(--muted)]">{t("settings.subtitle")}</p>
      </section>

      <section className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="px-4 py-4 sm:px-5">
          <div className="mb-4 flex items-center gap-2">
            <UserRound className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("settings.profileTitle")}
            </h2>
          </div>
          <form
            onSubmit={onSaveName}
            className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end"
          >
            <div className="space-y-2">
              <Label htmlFor="display-name">{t("settings.displayName")}</Label>
              <Input
                id="display-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
              />
              <p className="text-xs text-[var(--muted)]">
                {t("common.usernameRoleMeta", {
                  username: user.username,
                  role: roleLabel(user.role, t),
                })}
              </p>
            </div>
            <Button type="submit" disabled={pending || !nameDirty}>
              <Save className="h-4 w-4" />
              {t("settings.saveName")}
            </Button>
          </form>
        </div>

        <div className="px-4 py-4 sm:px-5">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("settings.passwordTitle")}
            </h2>
          </div>
          <form onSubmit={onChangePassword} className="grid max-w-md gap-3">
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
              />
            </div>
            <div>
              <Button type="submit" variant="secondary" disabled={pending}>
                {t("settings.changePassword")}
              </Button>
            </div>
          </form>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("settings.notificationsTitle")}
          </h2>
          <p className="text-sm text-[var(--muted)]">
            {t("settings.notificationsSubtitle")}
          </p>
        </div>
        <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
          {NOTIFICATION_TYPE_VALUES.map((value) => {
            const label = t(`notifications.type_${value}_label`);
            const description = t(`notifications.type_${value}_description`);
            const muted = preferences.mutedNotificationTypes.includes(value);
            return (
              <div
                key={value}
                className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--ink)]">
                    {label}
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--muted)]">
                    {description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!muted}
                  onClick={() => toggleMute(value)}
                  className={cn(
                    "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]",
                    !muted
                      ? "bg-[var(--primary)]"
                      : "bg-[var(--border-strong)]",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-5 w-5 rounded-full bg-[var(--surface-raised)] shadow transition-transform duration-150",
                      !muted ? "translate-x-6" : "translate-x-1",
                    )}
                  />
                  <span className="sr-only">
                    {muted
                      ? t("settings.unmute", { label })
                      : t("settings.mute", { label })}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("settings.appearanceTitle")}
          </h2>
          <p className="text-sm text-[var(--muted)]">
            {t("settings.appearanceSubtitle")}
          </p>
        </div>
        <div className="grid gap-5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-5">
          <div className="space-y-2">
            <Label id="language-label">{t("settings.language")}</Label>
            <div
              role="radiogroup"
              aria-labelledby="language-label"
              className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 sm:max-w-sm"
            >
              {(
                [
                  { value: "en" as AppLocale, label: t("settings.languageEn") },
                  { value: "th" as AppLocale, label: t("settings.languageTh") },
                ] as const
              ).map((option) => {
                const selected = locale === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => patchPreferences({ locale: option.value })}
                    className={cn(
                      "rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
                      selected
                        ? "bg-[var(--surface-raised)] text-[var(--ink)] shadow-sm"
                        : "text-[var(--muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <Label id="theme-label">{t("settings.theme")}</Label>
            <div
              role="radiogroup"
              aria-labelledby="theme-label"
              className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1"
            >
              {(
                [
                  { value: "system", label: t("settings.themeSystem") },
                  { value: "light", label: t("settings.themeLight") },
                  { value: "dark", label: t("settings.themeDark") },
                ] as const
              ).map((option) => {
                const selected = preferences.theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => patchPreferences({ theme: option.value })}
                    className={cn(
                      "rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
                      selected
                        ? "bg-[var(--surface-raised)] text-[var(--ink)] shadow-sm"
                        : "text-[var(--muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <Label id="density-label">{t("settings.density")}</Label>
            <div
              role="radiogroup"
              aria-labelledby="density-label"
              className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 sm:max-w-sm"
            >
              {(
                [
                  {
                    value: "comfortable",
                    label: t("settings.densityComfortable"),
                  },
                  { value: "compact", label: t("settings.densityCompact") },
                ] as const
              ).map((option) => {
                const selected = preferences.density === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => patchPreferences({ density: option.value })}
                    className={cn(
                      "rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
                      selected
                        ? "bg-[var(--surface-raised)] text-[var(--ink)] shadow-sm"
                        : "text-[var(--muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--muted)]">
              {t("settings.densityHint")}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("settings.defaultsTitle")}
          </h2>
          <p className="text-sm text-[var(--muted)]">
            {t("settings.defaultsSubtitle")}
          </p>
        </div>
        <div className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:grid-cols-3 sm:p-5">
          <div className="space-y-2">
            <Label htmlFor="default-scope">{t("settings.ownership")}</Label>
            <select
              id="default-scope"
              className="flex h-10 w-full rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-sm text-[var(--ink)]"
              value={preferences.defaultIssueScope}
              onChange={(e) =>
                patchPreferences({
                  defaultIssueScope: e.target
                    .value as UserPreferences["defaultIssueScope"],
                })
              }
            >
              <option value="">{t("settings.noDefault")}</option>
              <option value="mine">{t("settings.myIssues")}</option>
              <option value="assigned">{t("settings.assignedToMe")}</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="default-status">{t("settings.status")}</Label>
            <select
              id="default-status"
              className="flex h-10 w-full rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-sm text-[var(--ink)]"
              value={preferences.defaultIssueStatus}
              onChange={(e) =>
                patchPreferences({
                  defaultIssueStatus: e.target
                    .value as UserPreferences["defaultIssueStatus"],
                })
              }
            >
              <option value="">{t("settings.noDefault")}</option>
              {statuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="default-area">{t("settings.area")}</Label>
            <select
              id="default-area"
              className="flex h-10 w-full rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-sm text-[var(--ink)]"
              value={preferences.defaultIssueArea}
              onChange={(e) =>
                patchPreferences({
                  defaultIssueArea: e.target
                    .value as UserPreferences["defaultIssueArea"],
                })
              }
            >
              <option value="">{t("settings.noDefault")}</option>
              {scopes.map((scope) => (
                <option key={scope.value} value={scope.value}>
                  {scope.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}
