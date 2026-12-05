"use client";

import { signOut } from "next-auth/react";
import {
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  Settings2,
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

type NavSection = "work" | "account" | "manage";

type NavItem = {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: AppRole[];
  section: NavSection;
  match?: (pathname: string) => boolean;
};

const SECTION_LABEL: Record<NavSection, string> = {
  work: "nav.sectionWork",
  account: "nav.sectionAccount",
  manage: "nav.admin",
};

const links: NavItem[] = [
  {
    href: "/report",
    labelKey: "nav.report",
    icon: FileBarChart2,
    roles: ["QA"],
    section: "work",
  },
  {
    href: "/dashboard",
    labelKey: "nav.dashboard",
    icon: LayoutDashboard,
    roles: ["DEVELOPER", "ADMIN", "PM"],
    section: "work",
  },
  {
    href: "/progress",
    labelKey: "nav.progress",
    icon: FileBarChart2,
    roles: ["PM", "ADMIN"],
    section: "work",
  },
  {
    href: "/issues",
    labelKey: "nav.issues",
    icon: ListChecks,
    section: "work",
    match: (pathname) =>
      pathname === "/issues" || pathname.startsWith("/issues/"),
  },
  {
    href: "/test-cases",
    labelKey: "nav.testCases",
    icon: ClipboardList,
    section: "work",
    match: (pathname) =>
      pathname === "/test-cases" || pathname.startsWith("/test-cases/"),
  },
  {
    href: "/settings",
    labelKey: "nav.settings",
    icon: Settings,
    section: "account",
    match: (pathname) => pathname.startsWith("/settings"),
  },
  {
    href: "/admin",
    labelKey: "nav.people",
    icon: Users,
    roles: ["ADMIN"],
    section: "manage",
    match: (pathname) => pathname === "/admin",
  },
  {
    href: "/admin/activity",
    labelKey: "nav.activity",
    icon: ScrollText,
    roles: ["ADMIN"],
    section: "manage",
    match: (pathname) => pathname.startsWith("/admin/activity"),
  },
  {
    href: "/admin/settings",
    labelKey: "nav.workspace",
    icon: Settings2,
    roles: ["ADMIN"],
    section: "manage",
    match: (pathname) => pathname.startsWith("/admin/settings"),
  },
];

function isActive(link: NavItem, pathname: string) {
  if (link.match) return link.match(pathname);
  return pathname === link.href;
}

function WorkspaceMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-chip)] bg-[var(--ink)] text-[11px] font-semibold text-[var(--panel)]",
        className,
      )}
    >
      <span aria-hidden>Q</span>
    </span>
  );
}

function NavRowIcon({
  icon: Icon,
  active,
}: {
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <Icon
      className={cn(
        "h-4 w-4 shrink-0",
        active ? "text-[var(--ink)]" : "text-[var(--muted)]",
      )}
      aria-hidden
    />
  );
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
    <nav className="flex flex-col" aria-label={t("nav.primary")}>
      {nav.map((link, index) => {
        const active = isActive(link, pathname);
        const showSection =
          index === 0 || nav[index - 1]?.section !== link.section;
        const sectionGap = index > 0 && showSection;

        return (
          <div key={link.href}>
            {showSection ? (
              <p
                className={cn(
                  "px-2 pb-1 text-[11px] font-medium text-[var(--muted)]",
                  sectionGap ? "pt-3" : "pt-1",
                )}
              >
                {t(SECTION_LABEL[link.section])}
              </p>
            ) : null}
            <PendingNavLink
              href={link.href}
              onClick={onNavigate}
              className={cn(
                "group flex min-h-8 items-center gap-2 rounded-[var(--radius-control)] px-2 py-1.5 text-[13px] transition-colors duration-150",
                active
                  ? "bg-[var(--sidebar-active)] font-medium text-[var(--ink)]"
                  : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
              )}
              aria-current={active ? "page" : undefined}
            >
              <NavRowIcon icon={link.icon} active={active} />
              <span className="truncate">{t(link.labelKey)}</span>
            </PendingNavLink>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarFooter({
  user,
  t,
}: {
  user: { name: string; role: AppRole };
  t: ReturnType<typeof useT>;
}) {
  return (
    <div className="space-y-1 border-t border-[var(--border)] pt-3">
      <div className="flex items-center gap-2 rounded-[var(--radius-control)] px-2 py-1.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-active)] text-[11px] font-semibold text-[var(--ink)]">
          {user.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-tight text-[var(--ink)]">
            {user.name}
          </p>
          <p className="truncate text-[11px] text-[var(--muted)]">
            {roleLabel(user.role, t)}
          </p>
        </span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full justify-start text-[var(--muted)]"
        onClick={() => signOut({ callbackUrl: "/login" })}
      >
        <LogOut className="h-3.5 w-3.5" />
        {t("nav.signOut")}
      </Button>
    </div>
  );
}

function SidebarChrome({
  nav,
  pathname,
  user,
  orgName,
  orgNameSlot,
  onNavigate,
  homeHref,
}: {
  nav: NavItem[];
  pathname: string;
  user: { name: string; username: string; role: AppRole };
  orgName: string;
  orgNameSlot?: ReactNode;
  onNavigate?: () => void;
  homeHref: string;
}) {
  const t = useT();
  return (
    <>
      <div className="mb-1 px-1">
        <PendingNavLink
          href={homeHref}
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2 rounded-[var(--radius-control)] px-1 py-1 font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--hover)]"
        >
          <WorkspaceMark />
          <span className="truncate text-[13px]">{orgNameSlot ?? orgName}</span>
        </PendingNavLink>
      </div>
      <div className="flex-1 overflow-y-auto px-1">
        <SideNav nav={nav} pathname={pathname} onNavigate={onNavigate} />
      </div>
      <SidebarFooter user={user} t={t} />
    </>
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
  const homeHref = homePathForRole(user.role);

  if (pathname !== menuPath) {
    setMenuPath(pathname);
    setOpen(false);
  }
  if (!open && backdropReady) {
    setBackdropReady(false);
  }

  const nav = useMemo(
    () => links.filter((link) => !link.roles || link.roles.includes(user.role)),
    [user.role],
  );

  const warmHrefs = [...new Set(nav.map((link) => link.href))];

  useEffect(() => {
    if (!open) return;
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

  const sidebarProps = {
    nav,
    pathname,
    user,
    orgName,
    orgNameSlot,
    homeHref,
  };

  return (
    <NavigationPendingProvider>
      <div className="flex min-h-dvh w-full bg-[var(--panel)]">
        <PrefetchRoutes hrefs={warmHrefs} />

        <aside
          className="sticky top-0 hidden h-dvh w-[var(--rail-w)] shrink-0 flex-col overflow-hidden border-r border-[var(--border)] bg-[var(--sidebar)] px-2 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:flex"
          aria-label={t("nav.navigation")}
        >
          <SidebarChrome {...sidebarProps} />
        </aside>

        <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
          <header className="flex h-11 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-3 pt-[env(safe-area-inset-top)]">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 md:hidden"
              aria-expanded={open}
              aria-controls={drawerId}
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
            <PendingNavLink
              href={homeHref}
              className="flex min-w-0 items-center gap-2 font-medium text-[var(--ink)] md:hidden"
            >
              <WorkspaceMark />
              <span className="truncate text-[13px]">
                {orgNameSlot ?? orgName}
              </span>
            </PendingNavLink>
            <div className="ml-auto flex items-center gap-0.5">
              <AppearanceToggles />
              <NotificationBell />
            </div>
          </header>

          <main className="min-h-0 min-w-0 flex-1 overflow-auto bg-[var(--panel)]">
            <div className="px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 lg:px-6">
              {children}
            </div>
          </main>
        </div>

        <div className="md:hidden" aria-hidden={!open}>
          <button
            type="button"
            tabIndex={open && backdropReady ? 0 : -1}
            aria-label={t("nav.closeMenu")}
            className={cn(
              "fixed inset-0 z-[55] bg-black/40 transition-opacity duration-200",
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
              "fixed inset-y-0 left-0 z-[60] flex h-dvh w-[min(var(--rail-w),88vw)] flex-col overflow-hidden border-r border-[var(--border)] bg-[var(--sidebar)] px-2 py-3 pt-[env(safe-area-inset-top)] pb-[max(1rem,env(safe-area-inset-bottom))] transition-transform duration-200 ease-out",
              open ? "translate-x-0" : "-translate-x-full",
            )}
          >
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="mb-2 ml-auto h-8 w-8 shrink-0"
                onClick={() => setOpen(false)}
                aria-label={t("nav.closeMenu")}
              >
                <X className="h-4 w-4" />
              </Button>
              <SidebarChrome
                {...sidebarProps}
                onNavigate={() => setOpen(false)}
              />
            </div>
          </aside>
        </div>
      </div>
    </NavigationPendingProvider>
  );
}
