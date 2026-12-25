"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/locale-provider";
import { buildIssuesHref, type IssuesFilterBase } from "@/lib/issues-list-href";
import type { IssueViewMode } from "@/lib/issue-timeline";

const VIEWS: Array<{
  id: IssueViewMode;
  labelKey:
    | "issues.viewList"
    | "issues.viewGantt"
    | "issues.viewCalendar"
    | "issues.viewPeople";
  shortKey:
    | "issues.viewListShort"
    | "issues.viewGanttShort"
    | "issues.viewCalendarShort"
    | "issues.viewPeopleShort";
}> = [
  { id: "list", labelKey: "issues.viewList", shortKey: "issues.viewListShort" },
  {
    id: "gantt",
    labelKey: "issues.viewGantt",
    shortKey: "issues.viewGanttShort",
  },
  {
    id: "calendar",
    labelKey: "issues.viewCalendar",
    shortKey: "issues.viewCalendarShort",
  },
  {
    id: "people",
    labelKey: "issues.viewPeople",
    shortKey: "issues.viewPeopleShort",
  },
];

export function IssuesViewSwitcher({
  filterBase,
  activeView,
  className,
}: {
  filterBase: IssuesFilterBase;
  activeView: IssueViewMode;
  className?: string;
}) {
  const t = useT();

  return (
    <div
      className={cn("flex flex-wrap items-end gap-0.5", className)}
      role="radiogroup"
      aria-label={t("issues.filterView")}
    >
      {VIEWS.map((view) => {
        const href = buildIssuesHref(filterBase, {
          view: view.id === "list" ? undefined : view.id,
          month: view.id === "calendar" ? filterBase.month : undefined,
          page: undefined,
        });
        const active = activeView === view.id;
        return (
          <Link
            key={view.id}
            href={href}
            prefetch
            className={cn(
              "-mb-px border-b-2 px-2.5 pt-1 pb-2 text-[13px] outline-none transition-colors duration-150",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25",
              active
                ? "border-[var(--primary)] font-medium text-[var(--primary)]"
                : "border-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]",
            )}
            aria-current={active ? "page" : undefined}
            onClick={(e) => {
              if (
                active &&
                !e.metaKey &&
                !e.ctrlKey &&
                !e.shiftKey &&
                !e.altKey
              ) {
                e.preventDefault();
              }
            }}
          >
            <span className="sm:hidden">{t(view.shortKey)}</span>
            <span className="hidden sm:inline">{t(view.labelKey)}</span>
          </Link>
        );
      })}
    </div>
  );
}
