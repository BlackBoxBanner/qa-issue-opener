"use client";

import { signOut } from "next-auth/react";
import {
  Bug,
  FileBarChart2,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Settings,
  Settings2,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/notification-bell";
import {
  PendingNavLink,
  PrefetchRoutes,
} from "@/components/hover-prefetch-link";
import { NavigationPendingProvider } from "@/components/navigation-pending";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { homePathForRole } from "@/lib/home-path";
import type { AppRole } from "@/lib/types";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: AppRole[];
  match?: (pathname: string) => boolean;
  children?: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    match: (pathname: string) => boolean;
  }>;
};

const links: NavItem[] = [
  {
    href: "/report",
    label: "Report",
    icon: FileBarChart2,
    roles: ["QA"],
  },
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    roles: ["DEVELOPER", "ADMIN"],
  },
  {
    href: "/issues",
    label: "Issues",
    icon: ListChecks,
    match: (pathname) =>
      pathname === "/issues" ||
      (/^\/issues\/[^/]+$/.test(pathname) && !pathname.endsWith("/new")),
  },
  {
    href: "/issues/new",
    label: "New issue",
    icon: Bug,
    roles: ["QA"],
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    match: (pathname) => pathname.startsWith("/settings"),
  },
  {
    href: "/admin",
    label: "Admin",
    icon: Shield,
    roles: ["ADMIN"],
    match: (pathname) => pathname.startsWith("/admin"),
    children: [
      {
        href: "/admin",
        label: "People",
        icon: Users,
        match: (pathname) => pathname === "/admin",
      },
      {
        href: "/admin/settings",
        label: "Workspace",
        icon: Settings2,
        match: (pathname) => pathname.startsWith("/admin/settings"),
      },
    ],
  },
];

function isActive(link: NavItem, pathname: string) {
  if (link.match) return link.match(pathname);
  return pathname === link.href;
}

function SideNav({
  nav,
  pathname,
  onNavigate,
}: {
  nav: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Primary">
      {nav.map((link) => {
        const Icon = link.icon;
        const active = isActive(link, pathname);
        const showChildren =
          Boolean(link.children?.length) && pathname.startsWith(link.href);

        return (
          <div key={link.href}>
            <PendingNavLink
              href={link.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
                active && !showChildren
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : active && showChildren
                    ? "bg-[var(--surface)] text-[var(--ink)]"
                    : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {link.label}
            </PendingNavLink>

            {showChildren ? (
              <div className="mt-0.5 ml-3 space-y-0.5 border-l border-[var(--border)] pl-2">
                {link.children!.map((child) => {
                  const ChildIcon = child.icon;
                  const childActive = child.match(pathname);
                  return (
                    <PendingNavLink
                      key={child.href}
                      href={child.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors duration-150",
                        childActive
                          ? "bg-[var(--primary)] font-medium text-[var(--primary-fg)]"
                          : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]",
                      )}
                    >
                      <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                      {child.label}
                    </PendingNavLink>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

export function AppShell({
  children,
  user,
  orgName = "QA Issue Opener",
  orgNameSlot,
}: {
  children: React.ReactNode;
  user: { name: string; username: string; role: AppRole };
  orgName?: string;
  /** Streamed org name (e.g. Suspense); falls back to orgName string. */
  orgNameSlot?: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const drawerId = useId();

  const nav = links.filter(
    (link) => !link.roles || link.roles.includes(user.role),
  );

  const warmHrefs = [
    ...new Set(
      nav.flatMap((link) => [
        link.href,
        ...(link.children?.map((c) => c.href) ?? []),
      ]),
    ),
  ];

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <NavigationPendingProvider>
      <div className="min-h-screen bg-[var(--bg)]">
        <PrefetchRoutes hrefs={warmHrefs} />
        <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[color-mix(in_oklch,var(--surface-raised)_90%,transparent)] backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-expanded={open}
                aria-controls={drawerId}
                onClick={() => setOpen((v) => !v)}
                aria-label={open ? "Close menu" : "Open menu"}
              >
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
              <PendingNavLink
                href={homePathForRole(user.role)}
                className="flex items-center gap-2 font-semibold text-[var(--ink)]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)]">
                  <Bug className="h-4 w-4" />
                </span>
                <span className="hidden max-w-[12rem] truncate sm:inline">
                  {orgNameSlot ?? orgName}
                </span>
              </PendingNavLink>
            </div>
            <div className="flex items-center gap-2">
              <NotificationBell />
              <PendingNavLink
                href="/settings"
                className="hidden rounded-md px-2 py-1 text-right transition-colors hover:bg-[var(--surface)] sm:block"
                title="Open settings"
              >
                <p className="text-sm font-medium text-[var(--ink)]">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wide text-[var(--muted)]">
                  {user.role}
                </p>
              </PendingNavLink>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </div>
        </header>

        {/* Mobile drawer overlay — slides in from the left under the sticky header */}
        <div className="md:hidden" aria-hidden={!open}>
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            aria-label="Close menu"
            className={cn(
              "fixed inset-0 z-40 bg-black/40 transition-opacity duration-200",
              open ? "opacity-100" : "pointer-events-none opacity-0",
            )}
            onClick={() => setOpen(false)}
          />
          <aside
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className={cn(
              "fixed top-14 bottom-0 left-0 z-40 flex w-[min(18rem,85vw)] flex-col border-r border-[var(--border)] bg-[var(--surface-raised)] p-3 shadow-xl transition-transform duration-200 ease-out",
              open ? "translate-x-0" : "-translate-x-full",
            )}
          >
            <SideNav
              nav={nav}
              pathname={pathname}
              onNavigate={() => setOpen(false)}
            />
          </aside>
        </div>

        <div className="mx-auto grid max-w-6xl gap-4 px-3 py-4 sm:gap-6 sm:px-4 sm:py-6 md:grid-cols-[200px_1fr] lg:grid-cols-[220px_1fr]">
          <aside className="hidden h-fit rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-2 md:sticky md:top-[4.5rem] md:block">
            <SideNav nav={nav} pathname={pathname} />
          </aside>

          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </NavigationPendingProvider>
  );
}
