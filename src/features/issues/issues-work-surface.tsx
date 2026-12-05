"use client";

import type { ReactNode } from "react";
import { useT } from "@/i18n/locale-provider";
import type { IssueViewMode } from "@/lib/issue-timeline";
import { cn } from "@/lib/utils";

const VIEW_LABEL_KEYS: Record<
  IssueViewMode,
  | "issues.viewList"
  | "issues.viewGantt"
  | "issues.viewCalendar"
  | "issues.viewPeople"
> = {
  list: "issues.viewList",
  gantt: "issues.viewGantt",
  calendar: "issues.viewCalendar",
  people: "issues.viewPeople",
};

export function IssuesWorkSurface({
  view,
  truncated,
  headerExtra,
  children,
  footer,
  className,
}: {
  view: IssueViewMode;
  truncated?: boolean;
  headerExtra?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const t = useT();

  const showBar = Boolean(headerExtra) || truncated;

  return (
    <div
      className={cn(
        "relative -mx-3 min-w-0 overflow-hidden border-y border-[var(--border)] bg-[var(--panel)] sm:-mx-5 lg:-mx-6",
        className,
      )}
    >
      <h2 className="sr-only">{t(VIEW_LABEL_KEYS[view])}</h2>
      {showBar ? (
        <div className="flex flex-col gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {headerExtra}
          </div>
          {truncated ? (
            <p className="w-full text-xs text-[var(--warning-ink)] sm:ml-auto sm:w-auto sm:max-w-md sm:text-right">
              {t("issues.viewTruncated")}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="min-w-0 max-w-full overflow-x-auto">{children}</div>
      {footer ? (
        <div className="border-t border-[var(--border)] px-3 py-3 sm:px-5">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
