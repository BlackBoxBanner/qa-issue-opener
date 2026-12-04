"use client";

import Link from "next/link";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { useT } from "@/i18n/locale-provider";
import {
  bangkokTodayDate,
  calendarDateKey,
} from "@/lib/bangkok-calendar";
import {
  buildMonthGrid,
  groupIssuesByDueDate,
  parseMonthParam,
} from "@/lib/issue-timeline";
import type { IssuesFilterBase } from "@/lib/issues-list-href";
import { cn } from "@/lib/utils";
import type { IssuesListIssue } from "./issues-list-client";

const MAX_VISIBLE_PER_DAY = 3;

const WEEKDAY_KEYS = [
  "issues.calendarWeekdayMon",
  "issues.calendarWeekdayTue",
  "issues.calendarWeekdayWed",
  "issues.calendarWeekdayThu",
  "issues.calendarWeekdayFri",
  "issues.calendarWeekdaySat",
  "issues.calendarWeekdaySun",
] as const;

export function IssuesCalendarView({
  issues,
  monthParam,
}: {
  issues: IssuesListIssue[];
  filterBase: IssuesFilterBase;
  monthParam?: string;
}) {
  const t = useT();
  const todayKey = calendarDateKey(bangkokTodayDate());
  const { year, month } = parseMonthParam(monthParam);
  const grid = buildMonthGrid(year, month);
  const byDue = groupIssuesByDueDate(issues);
  const noDue = issues.filter((i) => !i.dueDate);

  return (
    <div className="space-y-4 p-3 sm:p-5">
      <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
        <div className="min-w-[36rem]">
          <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface)]">
            {WEEKDAY_KEYS.map((key) => (
              <div
                key={key}
                className="px-1 py-2 text-center text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]"
              >
                {t(key)}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {grid.map((cell) => {
              const dayIssues = byDue.get(cell.dateKey) ?? [];
              const dayNum = cell.dateKey.slice(8, 10);
              const isToday = cell.dateKey === todayKey;
              const visible = dayIssues.slice(0, MAX_VISIBLE_PER_DAY);
              const extra = dayIssues.length - visible.length;

              return (
                <div
                  key={cell.dateKey}
                  className={cn(
                    "min-h-[5.5rem] border-b border-r border-[var(--border)] p-1 [&:nth-child(7n)]:border-r-0",
                    !cell.inMonth && "bg-[var(--surface)]/80",
                  )}
                >
                  <div
                    className={cn(
                      "mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs",
                      cell.inMonth
                        ? "text-[var(--ink)]"
                        : "text-[var(--muted)]",
                      isToday &&
                        "bg-[var(--primary)] font-semibold text-[var(--primary-fg)]",
                    )}
                  >
                    {Number.parseInt(dayNum, 10)}
                  </div>
                  <ul className="space-y-0.5">
                    {visible.map((issue) => (
                      <li key={issue.id}>
                        <HoverPrefetchLink
                          href={`/issues/${issue.id}`}
                          className="block truncate rounded px-0.5 text-[10px] font-medium text-[var(--ink)] hover:bg-[var(--hover)] hover:underline"
                          title={issue.title}
                        >
                          {issue.code}
                        </HoverPrefetchLink>
                      </li>
                    ))}
                    {extra > 0 ? (
                      <li className="px-0.5 text-[10px] text-[var(--muted)]">
                        {t("issues.calendarMore", { count: extra })}
                      </li>
                    ) : null}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {noDue.length > 0 ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-3">
          <h3 className="text-xs font-medium text-[var(--muted)]">
            {t("issues.noDueDate")}
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {noDue.map((issue) => (
              <li key={issue.id}>
                <Link
                  href={`/issues/${issue.id}`}
                  prefetch
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-2 py-1 text-xs text-[var(--ink)] hover:bg-[var(--hover)]"
                >
                  <span className="font-mono text-[var(--muted)]">
                    {issue.code}
                  </span>
                  <span className="max-w-[12rem] truncate">{issue.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
