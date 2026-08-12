"use client";

import { FormEvent, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { KeyRound, Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import { applyAppearance } from "@/components/theme-sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ISSUE_SCOPES, ISSUE_STATUSES } from "@/lib/types";
import {
  NOTIFICATION_TYPE_OPTIONS,
  type UserPreferences,
} from "@/lib/user-preferences";
import { cn } from "@/lib/utils";
import type { PreferenceNotificationType } from "@/lib/user-preferences";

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
  const [user, setUser] = useState(initialUser);
  const [name, setName] = useState(initialUser.name);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, startTransition] = useTransition();

  const nameDirty = name.trim() !== user.name;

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
            typeof data.error === "string" ? data.error : "Could not update name",
          );
          return;
        }
        setUser(data.user);
        setName(data.user.name);
        await update({ name: data.user.name });
        router.refresh();
        toast.success("Display name updated");
      } catch {
        toast.error("Could not update name");
      }
    });
  }

  function onChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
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
              ? data.error
              : "Could not change password",
          );
          return;
        }
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        toast.success("Password changed");
      } catch {
        toast.error("Could not change password");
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
    applyAppearance(next.theme, next.density);

    saveChainRef.current = saveChainRef.current
      .catch(() => undefined)
      .then(async () => {
        const payload = preferencesRef.current;
        try {
          const res = await fetch("/api/me", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ preferences: payload }),
          });
          if (!res.ok) throw new Error("save failed");
          const data = await res.json();
          if (preferencesRef.current === payload) {
            preferencesRef.current = data.preferences;
            setPreferences(data.preferences);
            applyAppearance(data.preferences.theme, data.preferences.density);
          }
          router.refresh();
        } catch {
          toast.error("Could not save preferences");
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
        <p className="text-sm font-medium text-[var(--accent)]">Account</p>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Manage your profile, notifications, and how the app looks.
        </p>
      </section>

      <section className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="px-4 py-4 sm:px-5">
          <div className="mb-4 flex items-center gap-2">
            <UserRound className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">Profile</h2>
          </div>
          <form
            onSubmit={onSaveName}
            className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end"
          >
            <div className="space-y-2">
              <Label htmlFor="display-name">Display name</Label>
              <Input
                id="display-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
              />
              <p className="text-xs text-[var(--muted)]">
                Username <code className="text-[var(--ink)]">{user.username}</code>{" "}
                · Role {user.role}
              </p>
            </div>
            <Button type="submit" disabled={pending || !nameDirty}>
              <Save className="h-4 w-4" />
              Save name
            </Button>
          </form>
        </div>

        <div className="px-4 py-4 sm:px-5">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">Password</h2>
          </div>
          <form onSubmit={onChangePassword} className="grid max-w-md gap-3">
            <div className="space-y-2">
              <Label htmlFor="current-password">Current password</Label>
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
              <Label htmlFor="new-password">New password</Label>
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
              <Label htmlFor="confirm-password">Confirm new password</Label>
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
                Change password
              </Button>
            </div>
          </form>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Notifications
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Mute types you do not want in the in-app bell.
          </p>
        </div>
        <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
          {NOTIFICATION_TYPE_OPTIONS.map((option) => {
            const muted = preferences.mutedNotificationTypes.includes(
              option.value,
            );
            return (
              <div
                key={option.value}
                className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--ink)]">
                    {option.label}
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--muted)]">
                    {option.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!muted}
                                    onClick={() => toggleMute(option.value)}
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
                    {muted ? `Unmute ${option.label}` : `Mute ${option.label}`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink)]">Appearance</h2>
          <p className="text-sm text-[var(--muted)]">
            Theme applies immediately. System follows your OS setting.
          </p>
        </div>
        <div className="grid gap-5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-5">
          <div className="space-y-2">
            <Label id="theme-label">Theme</Label>
            <div
              role="radiogroup"
              aria-labelledby="theme-label"
              className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1"
            >
              {(
                [
                  { value: "system", label: "System" },
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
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
            <Label id="density-label">Density</Label>
            <div
              role="radiogroup"
              aria-labelledby="density-label"
              className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 sm:max-w-sm"
            >
              {(
                [
                  { value: "comfortable", label: "Comfortable" },
                  { value: "compact", label: "Compact" },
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
              Compact tightens list rows and controls.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Default issue filters
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Applied when you open Issues with no filters selected. Use All on
            the Issues page to bypass.
          </p>
        </div>
        <div className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:grid-cols-3 sm:p-5">
          <div className="space-y-2">
            <Label htmlFor="default-scope">Ownership</Label>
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
              <option value="">No default</option>
              <option value="mine">My issues</option>
              <option value="assigned">Assigned to me</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="default-status">Status</Label>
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
              <option value="">No default</option>
              {ISSUE_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="default-area">Area</Label>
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
              <option value="">No default</option>
              {ISSUE_SCOPES.map((scope) => (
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
