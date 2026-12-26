"use client";

import { signOut } from "next-auth/react";
import {
  CalendarRange,
  ClipboardList,
  Clock,
  Columns3,
  FolderKanban,
  Rocket,
  FileBarChart2,
  FileText,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  Settings2,
  Users,
  X,
} from "lucide-react";
import {
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ActiveProjectProvider } from "@/components/layout/active-project-context";
import { AppearanceToggles } from "@/components/appearance-toggles";
import { NotificationBell } from "@/components/notification-bell";
import { PendingNavLink } from "@/components/hover-prefetch-link";
import { NavigationPendingProvider } from "@/components/navigation-pending";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale-provider";
import { roleLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";
import { homePathForRole } from "@/lib/home-path";
import { canViewProjectSection } from "@/lib/project-access";
import type { ProjectNavEntry } from "@/lib/services/projects";
import type { AppRole } from "@/lib/types";

type NavSection = "work" | "project" | "account" | "manage";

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
  project: "tickets.project",
  account: "nav.sectionAccount",
  manage: "nav.admin",
};

function projectIdFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/projects\/([^/]+)/);
  return match?.[1] ?? null;
}

function buildProjectNavItems(
  project: ProjectNavEntry,
  isAdmin: boolean,
): NavItem[] {
  const canSee = (
    section: ProjectNavEntry["visibleSections"][number],
  ) =>
    isAdmin ||
    canViewProjectSection(
      { isAdmin: false, visibleSections: project.visibleSections },
      section,
    );

  const items: NavItem[] = [
    {
      href: `/projects/${project.id}`,
      labelKey: "projects.navOverview",
      icon: FolderKanban,
      section: "project",
      match: (pathname) => pathname === `/projects/${project.id}`,
    },
  ];

  if (canSee("tickets")) {
    items.push({
      href: `/tickets?project=${project.id}`,
      labelKey: "nav.tickets",
      icon: Inbox,
      section: "project",
      match: (pathname) =>
        pathname === "/tickets" || pathname.startsWith("/tickets/"),
    });
  }
  if (canSee("backlog")) {
    items.push({
      href: `/projects/${project.id}/backlog`,
      labelKey: "nav.backlog",
      icon: Layers,
      section: "project",
      match: (pathname) =>
        pathname === `/projects/${project.id}/backlog` ||
        pathname.startsWith(`/projects/${project.id}/backlog/`) ||
        pathname === "/backlog" ||
        pathname.startsWith("/backlog/"),
    });
  }
  if (canSee("sprints")) {
    items.push({
      href: `/projects/${project.id}/sprints`,
      labelKey: "nav.sprints",
      icon: CalendarRange,
      section: "project",
      match: (pathname) =>
        pathname === `/projects/${project.id}/sprints` ||
        pathname.startsWith("/sprints/"),
    });
  }
  if (canSee("board")) {
    items.push({
      href: `/projects/${project.id}/board`,
      labelKey: "nav.board",
      icon: Columns3,
      section: "project",
      match: (pathname) =>
        pathname === `/projects/${project.id}/board` || pathname === "/board",
    });
  }
  if (canSee("releases")) {
    items.push({
      href: `/projects/${project.id}/releases`,
      labelKey: "nav.releases",
      icon: Rocket,
      section: "project",
      match: (pathname) =>
        pathname === `/projects/${project.id}/releases` ||
        pathname.startsWith("/releases/"),
    });
  }
  if (canSee("backlog")) {
    items.push({
      href: `/projects/${project.id}/requirements`,
      labelKey: "nav.requirements",
      icon: FileText,
      section: "project",
      match: (pathname) =>
        pathname === `/projects/${project.id}/requirements` ||
        pathname === "/requirements",
    });
  }
  if (canSee("test_cases")) {
    items.push({
      href: `/projects/${project.id}/test-cases`,
      labelKey: "nav.testCases",
      icon: ClipboardList,
      section: "project",
      match: (pathname) =>
        pathname === `/projects/${project.id}/test-cases` ||
        pathname === "/test-cases" ||
        pathname.startsWith("/test-cases/"),
    });
  }
  if (canSee("progress")) {
    items.push({
      href: `/progress?project=${project.id}`,
      labelKey: "nav.progress",
      icon: FileBarChart2,
      section: "project",
      match: (pathname) => pathname === "/progress",
    });
  }
  return items;
}

function QueryProjectReader({
  onChange,
}: {
  onChange: (projectId: string | null) => void;
}) {
  const searchParams = useSearchParams();
  const projectParam = searchParams.get("project");
  useEffect(() => {
    onChange(projectParam);
  }, [projectParam, onChange]);
  return null;
}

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
    roles: ["DEVELOPER", "ADMIN", "PM", "MANAGEMENT"],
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
    href: "/work-log",
    labelKey: "nav.workLog",
    icon: Clock,
    section: "work",
    match: (pathname) => pathname.startsWith("/work-log"),
  },
  {
    href: "/projects",
    labelKey: "nav.projects",
    icon: FolderKanban,
    section: "work",
    match: (pathname) =>
      pathname === "/projects" ||
      (pathname.startsWith("/projects/") &&
        !pathname.includes("/backlog") &&
        !pathname.includes("/requirements") &&
        !pathname.includes("/sprints") &&
        !pathname.includes("/releases") &&
        !pathname.includes("/board") &&
        !pathname.includes("/test-cases")),
  },
  {
    href: "/requirements",
    labelKey: "nav.requirements",
    icon: FileText,
    section: "work",
    match: (pathname) =>
      pathname === "/requirements" || pathname.includes("/requirements"),
  },
  {
    href: "/tickets",
    labelKey: "nav.tickets",
    icon: Inbox,
    section: "work",
    match: (pathname) =>
      pathname === "/tickets" || pathname.startsWith("/tickets/"),
  },
  {
    href: "/backlog",
    labelKey: "nav.backlog",
    icon: Layers,
    section: "work",
    match: (pathname) =>
      pathname === "/backlog" ||
      pathname.startsWith("/backlog/") ||
      pathname.includes("/backlog"),
  },
  {
    href: "/sprints",
    labelKey: "nav.sprints",
    icon: CalendarRange,
    section: "work",
    match: (pathname) =>
      pathname === "/sprints" ||
      pathname.startsWith("/sprints/") ||
      pathname.includes("/sprints"),
  },
  {
    href: "/releases",
    labelKey: "nav.releases",
    icon: Rocket,
    section: "work",
    match: (pathname) =>
      pathname === "/releases" ||
      pathname.startsWith("/releases/") ||
      pathname.includes("/releases"),
  },
  {
    href: "/board",
    labelKey: "nav.board",
    icon: Columns3,
    section: "work",
    match: (pathname) => pathname === "/board" || pathname.includes("/board"),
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
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-chip)] bg-[var(--primary)] text-[11px] font-semibold text-[var(--primary-fg)]",
        className,
      )}
    >
      <span aria-hidden>R</span>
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
        active ? "text-[var(--primary)]" : "text-[var(--muted)]",
      )}
      aria-hidden
    />
  );
}

function SideNav({
  nav,
  pathname,
  activeProject,
  onNavigate,
}: {
  nav: NavItem[];
  pathname: string;
  activeProject: ProjectNavEntry | null;
  onNavigate?: () => void;
}) {
  const t = useT();
  const idPrefix = useId();

  const sections = useMemo(() => {
    const groups: { section: NavSection; items: NavItem[] }[] = [];
    for (const link of nav) {
      const last = groups[groups.length - 1];
      if (!last || last.section !== link.section) {
        groups.push({ section: link.section, items: [link] });
      } else {
        last.items.push(link);
      }
    }
    return groups;
  }, [nav]);

  return (
    <nav className="flex flex-col" aria-label={t("nav.primary")}>
      {sections.map((group, groupIndex) => {
        const headingId = `${idPrefix}-${group.section}-${groupIndex}`;
        const isProjectGroup = group.section === "project" && activeProject;
        return (
          <div
            key={headingId}
            role="group"
            aria-labelledby={headingId}
            className="flex flex-col"
          >
            {isProjectGroup ? (
              <div
                className={cn(
                  "mx-1 mb-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] px-2.5 py-2",
                  groupIndex > 0 ? "mt-3" : "mt-1",
                )}
              >
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex shrink-0 items-center rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--primary)]">
                    {activeProject.key}
                  </span>
                  <p
                    id={headingId}
                    className="truncate text-[12px] font-semibold text-[var(--ink)]"
                    title={activeProject.name}
                  >
                    {activeProject.name}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                  {activeProject.customRoleName ||
                    roleLabel(activeProject.effectiveRole, t)}
                </p>
              </div>
            ) : (
              <p
                id={headingId}
                className={cn(
                  "px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]",
                  groupIndex > 0 ? "pt-4" : "pt-1.5",
                )}
              >
                {t(SECTION_LABEL[group.section])}
              </p>
            )}
            {group.items.map((link) => {
              const active = isActive(link, pathname);
              return (
                <PendingNavLink
                  key={link.href}
                  href={link.href}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex min-h-8 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-1.5 text-[13px] transition-colors duration-150",
                    active
                      ? "bg-[var(--primary-soft)] font-medium text-[var(--primary)] before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--primary)]"
                      : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <NavRowIcon icon={link.icon} active={active} />
                  <span className="truncate">{t(link.labelKey)}</span>
                </PendingNavLink>
              );
            })}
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
  user: { name: string; username: string; role: AppRole };
  t: ReturnType<typeof useT>;
}) {
  const initial = (user.name.trim() || user.username.trim() || "?")
    .slice(0, 1)
    .toUpperCase();

  return (
    <div className="space-y-1 border-t border-[var(--border)] pt-3">
      <div className="flex items-center gap-2 rounded-[var(--radius-control)] px-2 py-1.5">
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-active)] text-[11px] font-semibold text-[var(--ink)]"
          aria-hidden="true"
        >
          {initial}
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
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        {t("nav.signOut")}
      </Button>
    </div>
  );
}

function SidebarChrome({
  nav,
  pathname,
  activeProject,
  user,
  orgName,
  orgNameSlot,
  onNavigate,
  onClose,
  homeHref,
}: {
  nav: NavItem[];
  pathname: string;
  activeProject: ProjectNavEntry | null;
  user: { name: string; username: string; role: AppRole };
  orgName: string;
  orgNameSlot?: ReactNode;
  onNavigate?: () => void;
  onClose?: () => void;
  homeHref: string;
}) {
  const t = useT();
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <PendingNavLink
          href={homeHref}
          onClick={onNavigate}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-control)] px-1 py-1 font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--hover)]"
        >
          <WorkspaceMark />
          <span className="truncate text-[13px]">{orgNameSlot ?? orgName}</span>
        </PendingNavLink>
        {onClose ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={onClose}
            aria-label={t("nav.closeMenu")}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <div className="flex-1 overflow-y-auto px-1">
        <SideNav
          nav={nav}
          pathname={pathname}
          activeProject={activeProject}
          onNavigate={onNavigate}
        />
      </div>
      <SidebarFooter user={user} t={t} />
    </>
  );
}

export function AppShell({
  children,
  user,
  projects = [],
  orgName = "Relay",
  orgNameSlot,
}: {
  children: React.ReactNode;
  user: { name: string; username: string; role: AppRole };
  projects?: ProjectNavEntry[];
  orgName?: string;
  /** Streamed org name (e.g. Suspense); falls back to orgName string. */
  orgNameSlot?: ReactNode;
}) {
  const t = useT();
  const pathname = usePathname();
  const [queryProjectId, setQueryProjectId] = useState<string | null>(null);
  const [contextProjectId, setContextProjectId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [backdropReady, setBackdropReady] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  const drawerId = useId();
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const homeHref = homePathForRole(user.role);

  if (pathname !== menuPath) {
    setMenuPath(pathname);
    setOpen(false);
  }
  if (!open && backdropReady) {
    setBackdropReady(false);
  }

  const activeProjectId =
    projectIdFromPathname(pathname) ?? queryProjectId ?? contextProjectId;
  const activeProject = useMemo(
    () =>
      activeProjectId
        ? (projects.find((p) => p.id === activeProjectId) ?? null)
        : null,
    [projects, activeProjectId],
  );

  const nav = useMemo(() => {
    if (user.role === "ADMIN") {
      const base = links.filter(
        (link) => !link.roles || link.roles.includes("ADMIN"),
      );
      const compactWorkHrefs = new Set([
        "/dashboard",
        "/projects",
        "/work-log",
        "/progress",
        "/test-cases",
      ]);
      if (!activeProject) {
        return base.filter(
          (link) =>
            link.section !== "work" || compactWorkHrefs.has(link.href),
        );
      }
      const projectItems = buildProjectNavItems(activeProject, true);
      const workItems = base.filter(
        (link) =>
          link.section === "work" &&
          (link.href === "/dashboard" ||
            link.href === "/projects" ||
            link.href === "/work-log"),
      );
      const rest = base.filter((link) => link.section !== "work");
      return [...workItems, ...projectItems, ...rest];
    }

    const workLinks = links.filter(
      (link) => link.href === "/projects" || link.href === "/work-log",
    );
    const settingsLink = links.filter((link) => link.href === "/settings");
    if (!activeProject) {
      return [...workLinks, ...settingsLink];
    }
    return [
      ...workLinks,
      ...buildProjectNavItems(activeProject, false),
      ...settingsLink,
    ];
  }, [user.role, activeProject]);

  const closeDrawer = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      queueMicrotask(() => menuToggleRef.current?.focus());
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-app-shell", "");
    return () => root.removeAttribute("data-app-shell");
  }, []);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      menuToggleRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const arm = window.setTimeout(() => setBackdropReady(true), 80);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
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
    activeProject,
    user,
    orgName,
    orgNameSlot,
    homeHref,
  };

  return (
    <NavigationPendingProvider>
      <Suspense fallback={null}>
        <QueryProjectReader onChange={setQueryProjectId} />
      </Suspense>
      <div className="flex h-dvh w-full overflow-hidden bg-[var(--panel)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-[var(--radius-control)] focus:bg-[var(--primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--primary-fg)] focus:shadow-[var(--shadow-overlay)]"
        >
          {t("nav.skipToContent")}
        </a>

        <aside
          className="hidden h-full w-[var(--rail-w)] shrink-0 flex-col overflow-hidden border-r border-[var(--border)] bg-[var(--sidebar)] px-2 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:flex"
          aria-label={t("nav.navigation")}
        >
          <SidebarChrome {...sidebarProps} />
        </aside>

        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-4 pt-[env(safe-area-inset-top)] shadow-[var(--nav-shadow)]">
            <Button
              ref={menuToggleRef}
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 md:hidden"
              aria-expanded={open}
              aria-controls={drawerId}
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
            >
              {open ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
            <PendingNavLink
              href={homeHref}
              className="flex min-w-0 items-center gap-2 font-medium text-[var(--ink)] md:hidden"
            >
              <WorkspaceMark />
              <span className="truncate text-[13px]">
                {activeProject ? activeProject.name : (orgNameSlot ?? orgName)}
              </span>
            </PendingNavLink>
            {activeProject ? (
              <PendingNavLink
                href={`/projects/${activeProject.id}`}
                className="hidden min-w-0 items-center gap-2 rounded-[var(--radius-control)] px-2 py-1 text-[13px] transition-colors hover:bg-[var(--hover)] md:inline-flex"
              >
                <span className="inline-flex shrink-0 items-center rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--muted)]">
                  {activeProject.key}
                </span>
                <span className="truncate font-medium text-[var(--ink)]">
                  {activeProject.name}
                </span>
              </PendingNavLink>
            ) : null}
            <div className="ml-auto flex items-center gap-0.5">
              <AppearanceToggles />
              <NotificationBell />
            </div>
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="min-h-0 min-w-0 flex-1 overflow-auto bg-[var(--panel)] outline-none"
          >
            <div className="px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 lg:px-6">
              <ActiveProjectProvider value={setContextProjectId}>
                {children}
              </ActiveProjectProvider>
            </div>
          </main>
        </div>

        <div
          className={cn(
            "md:hidden",
            !open && "invisible pointer-events-none",
          )}
          inert={!open || undefined}
        >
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
            onClick={() => closeDrawer(true)}
          />
          <aside
            id={drawerId}
            role="dialog"
            aria-modal={open || undefined}
            aria-label={t("nav.navigation")}
            className={cn(
              "fixed inset-y-0 left-0 z-[60] flex h-dvh w-[min(var(--rail-w),88vw)] flex-col overflow-hidden border-r border-[var(--border)] bg-[var(--sidebar)] px-2 py-3 pt-[env(safe-area-inset-top)] pb-[max(1rem,env(safe-area-inset-bottom))] transition-[transform,visibility] duration-200 ease-out",
              open ? "visible translate-x-0" : "invisible -translate-x-full",
            )}
          >
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <SidebarChrome
                {...sidebarProps}
                onNavigate={() => setOpen(false)}
                onClose={() => closeDrawer(true)}
              />
            </div>
          </aside>
        </div>
      </div>
    </NavigationPendingProvider>
  );
}
