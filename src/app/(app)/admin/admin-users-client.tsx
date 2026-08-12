"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

type RoleFilter = "ALL" | "QA" | "DEVELOPER" | "ADMIN";
type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export function AdminUsersClient({ users: initial }: { users: UserRow[] }) {
  const [users, setUsers] = useState(initial);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE");
  const [composerOpen, setComposerOpen] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"QA" | "DEVELOPER">("QA");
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
      developers: users.filter((u) => u.role === "DEVELOPER" && u.active).length,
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
            typeof data.error === "string" ? data.error : "Could not create user",
          );
          return;
        }
        setUsers((prev) =>
          [...prev, { ...data.user, _count: { issuesCreated: 0, issuesAssigned: 0 } }].sort(
            (a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name),
          ),
        );
        setName("");
        setUsername("");
        setPassword("");
        setRole("QA");
        setComposerOpen(false);
        toast.success(`${data.user.name} added`);
      } catch {
        toast.error("Could not create user");
      }
    });
  }

  function toggleActive(user: UserRow) {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/users/${user.id}`, {
          method: user.active ? "DELETE" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: user.active ? undefined : JSON.stringify({ active: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(
            typeof data.error === "string" ? data.error : "Update failed",
          );
          return;
        }
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id ? { ...u, active: !user.active } : u,
          ),
        );
        toast.success(user.active ? "Access removed" : "Access restored");
      } catch {
        toast.error("Update failed");
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[var(--accent)]">Administration</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink)]">
            People
          </h1>
          <p className="text-sm text-[var(--muted)]">
            {counts.active} active · {counts.qa} QA · {counts.developers}{" "}
            {counts.developers === 1 ? "developer" : "developers"}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
        >
          <UserPlus className="h-4 w-4" />
          {composerOpen ? "Close form" : "Add person"}
        </Button>
      </div>

      {composerOpen ? (
        <form
          onSubmit={onCreate}
          className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:grid-cols-2"
        >
          <div className="space-y-1.5 sm:col-span-2">
            <p className="text-sm font-medium text-[var(--ink)]">New account</p>
            <p className="text-xs text-[var(--muted)]">
              Creates a password login. Share credentials securely.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-name">Full name</Label>
            <Input
              id="admin-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Alex Nguyen"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-username">Username</Label>
            <Input
              id="admin-username"
              type="text"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              placeholder="alex"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-password">Temporary password</Label>
            <Input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              placeholder="At least 8 characters"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-role">Role</Label>
            <select
              id="admin-role"
              className="flex h-9 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
              value={role}
              onChange={(e) => setRole(e.target.value as "QA" | "DEVELOPER")}
            >
              <option value="QA">QA tester</option>
              <option value="DEVELOPER">Developer</option>
            </select>
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create account"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setComposerOpen(false)}
            >
              Cancel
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
            placeholder="Search by name or username"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["ALL", "All roles"],
              ["QA", "QA"],
              ["DEVELOPER", "Dev"],
              ["ADMIN", "Admin"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setRoleFilter(value)}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                roleFilter === value
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
              )}
            >
              {label}
            </button>
          ))}
          <span className="mx-1 hidden h-6 w-px bg-[var(--border)] sm:inline-block" />
          {(
            [
              ["ACTIVE", "Active"],
              ["INACTIVE", "Removed"],
              ["ALL", "Any"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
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
        <div className="hidden grid-cols-[1.4fr_1fr_100px_110px_100px] gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--muted)] md:grid">
          <span>Person</span>
          <span>Role / activity</span>
          <span>Status</span>
          <span>Issues</span>
          <span className="text-right">Action</span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">No people match</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Try clearing search or switching filters.
            </p>
          </div>
        ) : (
          filtered.map((user) => (
            <div
              key={user.id}
              className="grid gap-3 border-b border-[var(--border)] px-4 py-3 last:border-b-0 md:grid-cols-[1.4fr_1fr_100px_110px_100px] md:items-center"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-[var(--ink)]">{user.name}</p>
                <p className="truncate text-sm text-[var(--muted)]">{user.username}</p>
              </div>
              <div>
                <span
                  className={cn(
                    "inline-flex rounded-md px-2 py-0.5 text-xs font-medium",
                    user.role === "QA" &&
                      "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300",
                    user.role === "DEVELOPER" &&
                      "bg-violet-500/15 text-violet-800 dark:text-violet-300",
                    user.role === "ADMIN" &&
                      "bg-amber-500/15 text-amber-900 dark:text-amber-300",
                  )}
                >
                  {user.role === "DEVELOPER" ? "Developer" : user.role}
                </span>
              </div>
              <div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-medium",
                    user.active ? "text-[var(--success)]" : "text-[var(--muted)]",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      user.active ? "bg-[var(--success)]" : "bg-[var(--border-strong)]",
                    )}
                  />
                  {user.active ? "Active" : "Removed"}
                </span>
              </div>
              <p className="text-sm text-[var(--muted)]">
                {user._count.issuesCreated} created · {user._count.issuesAssigned} assigned
              </p>
              <div className="md:text-right">
                <Button
                  type="button"
                  size="sm"
                  variant={user.active ? "outline" : "secondary"}
                  disabled={pending}
                  onClick={() => toggleActive(user)}
                >
                  {user.active ? "Remove" : "Restore"}
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
