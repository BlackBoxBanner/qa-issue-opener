"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/locale-provider";
import { mapApiError, roleLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";

type UserRow = {
  id: string;
  name: string;
  username: string;
  role: AppRole;
  active: boolean;
  createdAt: string;
  _count: { issuesCreated: number; issuesAssigned: number };
};

type CreatableRole = "QA" | "DEVELOPER" | "PM";
type RoleFilter = "ALL" | CreatableRole | "ADMIN";
type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export function AdminUsersClient({ users: initial }: { users: UserRow[] }) {
  const t = useT();
  const [users, setUsers] = useState(initial);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [composerOpen, setComposerOpen] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<CreatableRole>("QA");
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== "ALL" && user.role !== roleFilter) return false;
      if (statusFilter === "ACTIVE" && !user.active) return false;
      if (statusFilter === "INACTIVE" && user.active) return false;
      if (!q) return true;
      return (
        user.name.toLowerCase().includes(q) ||
        user.username.toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter, statusFilter]);

  const counts = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => u.active).length,
      qa: users.filter((u) => u.role === "QA" && u.active).length,
      developers: users.filter((u) => u.role === "DEVELOPER" && u.active)
        .length,
      pm: users.filter((u) => u.role === "PM" && u.active).length,
    }),
    [users],
  );

  function onCreate(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, username, password, role }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(
            mapApiError(
              typeof data.error === "string"
                ? data.error
                : "Could not create user",
              t,
            ),
          );
          return;
        }
        setUsers((prev) =>
          [
            ...prev,
            { ...data.user, _count: { issuesCreated: 0, issuesAssigned: 0 } },
          ].sort(
            (a, b) =>
              a.role.localeCompare(b.role) || a.name.localeCompare(b.name),
          ),
        );
        setName("");
        setUsername("");
        setPassword("");
        setRole("QA");
        setComposerOpen(false);
        toast.success(t("toasts.userAdded", { name: data.user.name }));
      } catch {
        toast.error(t("errors.couldNotCreateUser"));
      }
    });
  }

  function openResetPassword(userId: string) {
    setResetUserId(userId);
    setResetPassword("");
    setResetConfirm("");
  }

  function closeResetPassword() {
    setResetUserId(null);
    setResetPassword("");
    setResetConfirm("");
  }

  function onResetPassword(e: FormEvent, user: UserRow) {
    e.preventDefault();
    if (resetPassword !== resetConfirm) {
      toast.error(t("errors.passwordsDoNotMatch"));
      return;
    }
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/users/${user.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: resetPassword }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(
            mapApiError(
              typeof data.error === "string" ? data.error : "Update failed",
              t,
            ),
          );
          return;
        }
        closeResetPassword();
        toast.success(t("toasts.passwordReset", { name: user.name }));
      } catch {
        toast.error(t("errors.updateFailed"));
      }
    });
  }

  function onDeleteUser(user: UserRow) {
    if (
      !window.confirm(
        t("admin.deleteConfirm", { name: user.name, username: user.username }),
      )
    ) {
      return;
    }
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/users/${user.id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(
            mapApiError(
              typeof data.error === "string" ? data.error : "Update failed",
              t,
            ),
          );
          return;
        }
        if (resetUserId === user.id) closeResetPassword();
        setUsers((prev) => prev.filter((u) => u.id !== user.id));
        toast.success(t("toasts.userDeleted", { name: user.name }));
      } catch {
        toast.error(t("errors.updateFailed"));
      }
    });
  }

  const roleFilters = [
    ["ALL", t("admin.filterAllRoles")],
    ["QA", t("admin.filterQa")],
    ["DEVELOPER", t("admin.filterDev")],
    ["PM", t("admin.filterPm")],
    ["ADMIN", t("admin.filterAdmin")],
  ] as const;

  const statusFilters = [
    ["ACTIVE", t("admin.filterActive")],
    ["INACTIVE", t("admin.filterRemoved")],
    ["ALL", t("admin.filterAny")],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--accent)]">
            {t("admin.eyebrow")}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
            {t("admin.peopleTitle")}
          </h1>
          <p className="text-sm text-[var(--muted)]">
            {t("common.activeCountSummary", {
              active: counts.active,
              qa: counts.qa,
              developers: counts.developers,
              developerLabel:
                counts.developers === 1
                  ? t("common.developer_one")
                  : t("common.developer_other"),
              pm: counts.pm,
            })}
          </p>
        </div>
        <Button
          type="button"
          className="w-full sm:w-auto"
          onClick={() => setComposerOpen((v) => !v)}
        >
          <UserPlus className="h-4 w-4" />
          {composerOpen ? t("admin.closeForm") : t("admin.addPerson")}
        </Button>
      </div>

      {composerOpen ? (
        <form
          onSubmit={onCreate}
          className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:grid-cols-2"
        >
          <div className="space-y-1.5 sm:col-span-2">
            <p className="text-sm font-medium text-[var(--ink)]">
              {t("admin.newAccount")}
            </p>
            <p className="text-xs text-[var(--muted)]">
              {t("admin.newAccountHint")}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-name">{t("admin.fullName")}</Label>
            <Input
              id="admin-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder={t("admin.fullNamePlaceholder")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-username">{t("admin.username")}</Label>
            <Input
              id="admin-username"
              type="text"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              placeholder={t("admin.usernamePlaceholder")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-password">
              {t("admin.temporaryPassword")}
            </Label>
            <Input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              placeholder={t("admin.passwordPlaceholder")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-role">{t("admin.role")}</Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as CreatableRole)}
            >
              <SelectTrigger id="admin-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="QA">{t("admin.roleQaTester")}</SelectItem>
                <SelectItem value="DEVELOPER">
                  {t("admin.roleDeveloper")}
                </SelectItem>
                <SelectItem value="PM">{t("admin.rolePm")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? t("common.creating") : t("admin.createAccount")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setComposerOpen(false)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <Input
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("admin.searchPlaceholder")}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {roleFilters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setRoleFilter(value)}
              className={cn(
                "inline-flex min-h-10 items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                roleFilter === value
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
              )}
            >
              {label}
            </button>
          ))}
          <span className="mx-1 hidden h-6 w-px bg-[var(--border)] sm:inline-block" />
          {statusFilters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              className={cn(
                "inline-flex min-h-10 items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                statusFilter === value
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_100px_110px_minmax(200px,auto)] gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--muted)] lg:grid">
          <span>{t("admin.colPerson")}</span>
          <span>{t("admin.colRoleActivity")}</span>
          <span>{t("admin.colStatus")}</span>
          <span>{t("admin.colIssues")}</span>
          <span className="text-right">{t("admin.colAction")}</span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              {t("admin.emptyTitle")}
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("admin.emptyHint")}
            </p>
          </div>
        ) : (
          filtered.map((user) => (
            <div
              key={user.id}
              className="border-b border-[var(--border)] last:border-b-0"
            >
              <div className="grid gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_100px_110px_minmax(200px,auto)] lg:items-center">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--ink)]">
                    {user.name}
                  </p>
                  <p className="truncate text-sm text-[var(--muted)]">
                    {user.username}
                  </p>
                </div>
                <div>
                  <span
                    className={cn(
                      "inline-flex rounded-md px-2 py-0.5 text-xs font-medium",
                      user.role === "QA" &&
                        "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300",
                      user.role === "DEVELOPER" &&
                        "bg-violet-500/15 text-violet-800 dark:text-violet-300",
                      user.role === "PM" &&
                        "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
                      user.role === "ADMIN" &&
                        "bg-amber-500/15 text-amber-900 dark:text-amber-300",
                    )}
                  >
                    {roleLabel(user.role, t)}
                  </span>
                </div>
                <div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-xs font-medium",
                      user.active
                        ? "text-[var(--success)]"
                        : "text-[var(--muted)]",
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        user.active
                          ? "bg-[var(--success)]"
                          : "bg-[var(--border-strong)]",
                      )}
                    />
                    {user.active
                      ? t("admin.statusActive")
                      : t("admin.statusRemoved")}
                  </span>
                </div>
                <p className="text-sm text-[var(--muted)]">
                  {t("common.issuesCreatedAssigned", {
                    created: user._count.issuesCreated,
                    assigned: user._count.issuesAssigned,
                  })}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="w-full sm:w-auto"
                    disabled={pending}
                    onClick={() =>
                      resetUserId === user.id
                        ? closeResetPassword()
                        : openResetPassword(user.id)
                    }
                  >
                    {t("admin.resetPassword")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    className="w-full sm:w-auto"
                    disabled={pending}
                    onClick={() => onDeleteUser(user)}
                  >
                    {t("admin.deleteUser")}
                  </Button>
                </div>
              </div>
              {resetUserId === user.id ? (
                <form
                  onSubmit={(e) => onResetPassword(e, user)}
                  className="grid gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:grid-cols-2"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {t("admin.resetPasswordTitle", { name: user.name })}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {t("admin.resetPasswordHint")}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`reset-password-${user.id}`}>
                      {t("admin.resetPasswordNew")}
                    </Label>
                    <Input
                      id={`reset-password-${user.id}`}
                      type="password"
                      autoComplete="new-password"
                      value={resetPassword}
                      onChange={(e) => setResetPassword(e.target.value)}
                      required
                      minLength={8}
                      placeholder={t("admin.passwordPlaceholder")}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`reset-confirm-${user.id}`}>
                      {t("admin.resetPasswordConfirm")}
                    </Label>
                    <Input
                      id={`reset-confirm-${user.id}`}
                      type="password"
                      autoComplete="new-password"
                      value={resetConfirm}
                      onChange={(e) => setResetConfirm(e.target.value)}
                      required
                      minLength={8}
                      placeholder={t("admin.passwordPlaceholder")}
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <Button type="submit" size="sm" disabled={pending}>
                      {t("admin.resetPasswordSave")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={closeResetPassword}
                    >
                      {t("admin.resetPasswordCancel")}
                    </Button>
                  </div>
                </form>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
