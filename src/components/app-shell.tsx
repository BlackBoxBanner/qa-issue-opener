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
  ScrollText,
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
        href: "/admin/activity",
        labelKey: "nav.activity",
        icon: ScrollText,
        match: (pathname) => pathname.startsWith("/admin/activity"),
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
  inverted = false,
}: {
  nav: NavItem[];
  pathname: string;
  onNavigate?: () => void;
  inverted?: boolean;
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
                "group flex min-h-9 items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors duration-150",
                inverted
                  ? active && !showChildren
                    ? "bg-[var(--chrome-fg)]/12 text-[var(--chrome-fg)]"
                    : "text-[var(--chrome-muted)] hover:bg-[var(--chrome-fg)]/8 hover:text-[var(--chrome-fg)]"
                  : active && !showChildren
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : active && showChildren
                      ? "bg-[var(--hover)] text-[var(--ink)]"
                      : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
              )}
            >
              <Icon className="h-4 w-4 shrink-0 opacity-85" />
              {t(link.labelKey)}
            </PendingNavLink>

            {showChildren ? (
              <div
                className={cn(
                  "mt-0.5 ml-3 space-y-0.5 border-l pl-2",
                  inverted
                    ? "border-[var(--chrome-fg)]/15"
                    : "border-[var(--border)]",
                )}
              >
                {link.children!.map((child) => {
                  const ChildIcon = child.icon;
                  const childActive = child.match(pathname);
                  return (
                    <PendingNavLink
                      key={child.href}
                      href={child.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex min-h-8 items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors duration-150",
                        inverted
                          ? childActive
                            ? "bg-[var(--chrome-fg)]/12 font-medium text-[var(--chrome-fg)]"
                            : "text-[var(--chrome-muted)] hover:bg-[var(--chrome-fg)]/8 hover:text-[var(--chrome-fg)]"
                          : childActive
                            ? "bg-[var(--primary)] font-medium text-[var(--primary-fg)]"
                            : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
                      )}
                    >
                      <ChildIcon className="h-3.5 w-3.5 shrink-0 opacity-85" />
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
  const [backdropReady, setBackdropReady] = useState(false);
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
    if (!open) {
      setBackdropReady(false);
      return;
    }
    // Avoid the opening click falling through onto the backdrop and
    // immediately closing the drawer ("nav disappears").
    const arm = window.setTimeout(() => setBackdropReady(true), 80);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(arm);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <NavigationPendingProvider>
      <div className="flex min-h-dvh w-full flex-col bg-transparent">
        <PrefetchRoutes hrefs={warmHrefs} />

        {/* Full-bleed chrome bar */}
        <header className="sticky top-0 z-50 w-full border-b border-[color-mix(in_oklch,var(--chrome-fg)_12%,transparent)] bg-[var(--chrome)] pt-[env(safe-area-inset-top)] text-[var(--chrome-fg)]">
          <div className="flex h-12 w-full min-w-0 items-center justify-between gap-3 px-3 sm:px-5 lg:px-7">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-[var(--chrome-fg)] hover:bg-[var(--chrome-fg)]/10 hover:text-[var(--chrome-fg)] md:hidden"
                aria-expanded={open}
                aria-controls={drawerId}
                onClick={() => setOpen((v) => !v)}
                aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
              >
                {open ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </Button>
              <PendingNavLink
                href={homePathForRole(user.role)}
                className="flex min-w-0 items-center gap-2.5 font-semibold text-[var(--chrome-fg)]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--warning-soft)] text-[var(--warning-ink)]">
                  <Bug className="h-3.5 w-3.5" />
                </span>
                <span className="truncate font-mono text-[12px] tracking-[0.08em] uppercase sm:max-w-[18rem] sm:text-[13px]">
                  {orgNameSlot ?? orgName}
                </span>
              </PendingNavLink>
            </div>
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5 [&_button]:text-[var(--chrome-muted)] [&_button:hover]:bg-[var(--chrome-fg)]/10 [&_button:hover]:text-[var(--chrome-fg)]">
              <AppearanceToggles />
              <NotificationBell />
              <PendingNavLink
                href="/settings"
                className="hidden rounded-md px-2 py-1 text-right transition-colors hover:bg-[var(--chrome-fg)]/10 sm:block"
                title={t("common.openSettings")}
              >
                <p className="text-[13px] font-medium leading-tight text-[var(--chrome-fg)]">
                  {user.name}
                </p>
                <p className="font-mono text-[10px] tracking-wide text-[var(--chrome-muted)] uppercase">
                  {roleLabel(user.role, t)}
                </p>
              </PendingNavLink>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-[var(--chrome-muted)] hover:bg-[var(--chrome-fg)]/10 hover:text-[var(--chrome-fg)]"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("nav.signOut")}</span>
              </Button>
            </div>
          </div>
        </header>

        {/* Mobile drawer — full-height from top; backdrop armed after open */}
        <div className="md:hidden" aria-hidden={!open}>
          <button
            type="button"
            tabIndex={open && backdropReady ? 0 : -1}
            aria-label={t("nav.closeMenu")}
            className={cn(
              "fixed inset-0 z-[55] bg-[color-mix(in_oklch,var(--chrome)_55%,transparent)] transition-opacity duration-200",
              "outline-none focus:outline-none focus-visible:outline-none",
              open ? "opacity-100" : "opacity-0",
              open && backdropReady
                ? "pointer-events-auto"
                : "pointer-events-none",
            )}
            onClick={() => setOpen(false)}
          />
          <aside
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.navigation")}
            className={cn(
              "fixed inset-y-0 left-0 z-[60] flex h-dvh w-[min(var(--rail-w),88vw)] flex-col overflow-y-auto border-r border-[var(--border)] bg-[var(--sidebar)] pt-[env(safe-area-inset-top)] pb-[max(1rem,env(safe-area-inset-bottom))] transition-transform duration-200 ease-out",
              open ? "translate-x-0" : "-translate-x-full",
            )}
          >
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--warning-soft)] text-[var(--warning-ink)]">
                  <Bug className="h-3.5 w-3.5" />
                </span>
                <span className="truncate font-mono text-[11px] tracking-[0.08em] text-[var(--ink)] uppercase">
                  {orgNameSlot ?? orgName}
                </span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => setOpen(false)}
                aria-label={t("nav.closeMenu")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3">
              <SideNav
                nav={nav}
                pathname={pathname}
                onNavigate={() => setOpen(false)}
              />
            </div>
          </aside>
        </div>

        {/* Full-width edge-to-edge workspace */}
        <div className="flex w-full min-w-0 flex-1">
          <aside
            className="sticky top-[calc(3rem+env(safe-area-inset-top))] hidden h-[calc(100dvh-3rem-env(safe-area-inset-top))] w-[var(--rail-w)] shrink-0 overflow-y-auto border-r border-[var(--border)] bg-[var(--sidebar)]/90 px-3 py-5 backdrop-blur-sm md:block"
            aria-label={t("nav.navigation")}
          >
            <SideNav nav={nav} pathname={pathname} />
          </aside>

          <main className="min-w-0 flex-1 px-3 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5 lg:px-8 xl:px-10">
            {children}
          </main>
        </div>
      </div>
    </NavigationPendingProvider>
  );
}
