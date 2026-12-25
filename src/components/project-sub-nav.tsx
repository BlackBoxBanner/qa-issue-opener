"use client";

import {
  CalendarRange,
  ChevronRight,
  ClipboardList,
  Columns3,
  FileBarChart2,
  FileText,
  FolderKanban,
  Inbox,
  Layers,
  Rocket,
} from "lucide-react";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";

export type ProjectSubNavActive =
  | "overview"
  | "tickets"
  | "backlog"
  | "requirements"
  | "sprints"
  | "board"
  | "releases"
  | "test_cases"
  | "progress";

type TabDef = {
  key: ProjectSubNavActive;
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Shows a subtle step chevron before the item to communicate ticket-to-release flow. */
  flowArrowAfter?: boolean;
};

export function ProjectSubNav({
  projectId,
  active,
  showProgress = false,
  className,
}: {
  projectId: string;
  active: ProjectSubNavActive;
  showProgress?: boolean;
  className?: string;
}) {
  const t = useT();

  const tabs: TabDef[] = [
    {
      key: "overview",
      href: `/projects/${projectId}`,
      labelKey: "projects.navOverview",
      icon: FolderKanban,
    },
    {
      key: "tickets",
      href: `/tickets?project=${projectId}`,
      labelKey: "nav.tickets",
      icon: Inbox,
      flowArrowAfter: true,
    },
    {
      key: "backlog",
      href: `/projects/${projectId}/backlog`,
      labelKey: "nav.backlog",
      icon: Layers,
      flowArrowAfter: true,
    },
    {
      key: "sprints",
      href: `/projects/${projectId}/sprints`,
      labelKey: "nav.sprints",
      icon: CalendarRange,
      flowArrowAfter: true,
    },
    {
      key: "board",
      href: `/projects/${projectId}/board`,
      labelKey: "nav.board",
      icon: Columns3,
      flowArrowAfter: true,
    },
    {
      key: "releases",
      href: `/projects/${projectId}/releases`,
      labelKey: "nav.releases",
      icon: Rocket,
    },
    {
      key: "requirements",
      href: `/projects/${projectId}/requirements`,
      labelKey: "nav.requirements",
      icon: FileText,
    },
    {
      key: "test_cases",
      href: `/projects/${projectId}/test-cases`,
      labelKey: "nav.testCases",
      icon: ClipboardList,
    },
    ...(showProgress
      ? [
          {
            key: "progress" as const,
            href: `/progress?project=${projectId}`,
            labelKey: "nav.progress",
            icon: FileBarChart2,
          },
        ]
      : []),
  ];

  return (
    <nav
      aria-label={t("projects.navLabel")}
      className={cn(
        "-mx-1 flex items-center gap-0.5 overflow-x-auto border-b border-[var(--border)] px-1 md:hidden",
        className,
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isCurrent = tab.key === active;
        return (
          <div key={tab.key} className="flex shrink-0 items-center">
            <HoverPrefetchLink
              href={tab.href}
              aria-current={isCurrent ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-[13px] whitespace-nowrap transition-colors duration-150",
                isCurrent
                  ? "border-[var(--primary)] font-medium text-[var(--primary)]"
                  : "border-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]",
              )}
            >
              <Icon
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  isCurrent ? "text-[var(--primary)]" : "text-[var(--muted)]",
                )}
                aria-hidden="true"
              />
              <span>{t(tab.labelKey)}</span>
            </HoverPrefetchLink>
            {tab.flowArrowAfter ? (
              <ChevronRight
                className="h-3 w-3 shrink-0 text-[var(--border-strong)]"
                aria-hidden="true"
              />
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
