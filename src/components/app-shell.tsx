"use client";

import { signOut } from "next-auth/react";
import {
  Bug,
  FileBarChart2,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Settings,
  Settings2,
  Shield,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppearanceToggles } from "@/components/appearance-toggles";
import { NotificationBell } from "@/components/notification-bell";
import {
  PendingNavLink,
  PrefetchRoutes,
} from "@/components/hover-prefetch-link";
import { NavigationPendingProvider } from "@/components/navigation-pending";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale-provider";
import { roleLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";
import { homePathForRole } from "@/lib/home-path";
import type { AppRole } from "@/lib/types";

type NavItem = {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: AppRole[];
  match?: (pathname: string) => boolean;
  children?: Array<{
    href: string;
    labelKey: string;
    icon: React.ComponentType<{ className?: string }>;
    match: (pathname: string) => boolean;
  }>;
};

const links: NavItem[] = [
  {
    href: "/report",
    labelKey: "nav.report",
    icon: FileBarChart2,
    roles: ["QA"],
  },
  {
    href: "/dashboard",
    labelKey: "nav.dashboard",
    icon: LayoutDashboard,
    roles: ["DEVELOPER", "ADMIN", "PM"],
  },
  {
    href: "/progress",
    labelKey: "nav.progress",
    icon: FileBarChart2,
    roles: ["PM", "ADMIN"],
  },
  {
    href: "/issues",
    labelKey: "nav.issues",
    icon: ListChecks,
    match: (pathname) =>
      pathname === "/issues" ||
      (/^\/issues\/[^/]+$/.test(pathname) && !pathname.endsWith("/new")),
  },
  {
    href: "/issues/new",
    labelKey: "nav.newIssue",
    icon: Bug,
    roles: ["QA"],
  },
  {
    href: "/feature-requests",
    labelKey: "nav.featureRequests",
    icon: FlaskConical,
    roles: ["QA", "DEVELOPER", "ADMIN"],
    match: (pathname) =>
      pathname === "/feature-requests" ||
      (/^\/feature-requests\/[^/]+$/.test(pathname) &&
        !pathname.endsWith("/new")),
  },
  {
    href: "/feature-requests/new",
    labelKey: "nav.newFeatureRequest",
    icon: Sparkles,
    roles: ["DEVELOPER", "ADMIN"],
  },
  {
    href: "/settings",
    labelKey: "nav.settings",
    icon: Settings,
    match: (pathname) => pathname.startsWith("/settings"),
  },
  {
    href: "/admin",
    labelKey: "nav.admin",
    icon: Shield,
    roles: ["ADMIN"],
    match: (pathname) => pathname.startsWith("/admin"),
    children: [
      {
        href: "/admin",
        labelKey: "nav.people",
        icon: Users,
        match: (pathname) => pathname === "/admin",
      },
      {
        href: "/admin/settings",
        labelKey: "nav.workspace",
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
  const t = useT();
  return (
    <nav className="flex flex-col gap-0.5" aria-label={t("nav.primary")}>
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
                "flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
                active && !showChildren
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : active && showChildren
                    ? "bg-[var(--surface)] text-[var(--ink)]"
                    : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {t(link.labelKey)}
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
                        "flex min-h-10 items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors duration-150",
                        childActive
                          ? "bg-[var(--primary)] font-medium text-[var(--primary-fg)]"
                          : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]",
                      )}
                    >
                      <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                      {t(child.labelKey)}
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
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  const drawerId = useId();

  if (pathname !== menuPath) {
    setMenuPath(pathname);
    setOpen(false);
  }

  const nav = useMemo(
    () => links.filter((link) => !link.roles || link.roles.includes(user.role)),
    [user.role],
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
        <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[color-mix(in_oklch,var(--surface-raised)_90%,transparent)] pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl min-w-0 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 md:hidden"
                aria-expanded={open}
                aria-controls={drawerId}
                onClick={() => setOpen((v) => !v)}
                aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
              >
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
              <PendingNavLink
                href={homePathForRole(user.role)}
                className="flex min-w-0 items-center gap-2 font-semibold text-[var(--ink)]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)]">
                  <Bug className="h-4 w-4" />
                </span>
                <span className="truncate text-sm sm:max-w-[12rem] sm:text-base">
                  {orgNameSlot ?? orgName}
                </span>
              </PendingNavLink>
            </div>
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
              <AppearanceToggles />
              <NotificationBell />
              <PendingNavLink
                href="/settings"
                className="hidden rounded-md px-2 py-1 text-right transition-colors hover:bg-[var(--surface)] sm:block"
                title={t("common.openSettings")}
              >
                <p className="text-sm font-medium text-[var(--ink)]">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wide text-[var(--muted)]">
                  {roleLabel(user.role, t)}
                </p>
              </PendingNavLink>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">{t("nav.signOut")}</span>
              </Button>
            </div>
          </div>
        </header>

        <div className="md:hidden" aria-hidden={!open}>
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            aria-label={t("nav.closeMenu")}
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
            aria-label={t("nav.navigation")}
            className={cn(
              "fixed top-[calc(3.5rem+env(safe-area-inset-top))] bottom-0 left-0 z-40 flex w-[min(18rem,85vw)] flex-col overflow-y-auto border-r border-[var(--border)] bg-[var(--surface-raised)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-xl transition-transform duration-200 ease-out",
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

        <div className="mx-auto grid max-w-6xl gap-4 px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:gap-6 sm:px-4 sm:py-6 md:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="hidden h-fit rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-2 md:sticky md:top-[calc(4.5rem+env(safe-area-inset-top))] md:block">
            <SideNav nav={nav} pathname={pathname} />
          </aside>

          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </NavigationPendingProvider>
  );
}
