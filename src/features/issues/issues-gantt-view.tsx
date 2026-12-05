"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { format } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { useLocale, useT } from "@/i18n/locale-provider";
import {
  bangkokTodayDate,
  localDateFromUtcCalendar,
} from "@/lib/bangkok-calendar";
import {
  barLayout,
  ganttWeekMarkers,
  ganttWindow,
  issueBarSpan,
  statusBarColor,
} from "@/lib/issue-timeline";
import type { IssuesListIssue } from "./issues-list-client";

const ROW_HEIGHT = 36;
const DAY_WIDTH = 28;

export function IssuesGanttView({ issues }: { issues: IssuesListIssue[] }) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const today = bangkokTodayDate();

  const scheduled: Array<{
    issue: IssuesListIssue;
    span: { start: Date; end: Date };
  }> = [];
  const unscheduled: IssuesListIssue[] = [];

  for (const issue of issues) {
    const span = issueBarSpan({
      startDate: issue.startDate,
      dueDate: issue.dueDate,
    });
    if (span) scheduled.push({ issue, span });
    else unscheduled.push(issue);
  }

  const { rangeStart, totalDays } = ganttWindow(
    issues.map((i) => ({
      startDate: i.startDate,
      dueDate: i.dueDate,
    })),
  );
  const timelineWidth = totalDays * DAY_WIDTH;
  const weekMarkers = ganttWeekMarkers(rangeStart, totalDays);
  const todayOffset =
    Math.round((today.getTime() - rangeStart.getTime()) / 86400000) * DAY_WIDTH;

  return (
    <div className="space-y-4 p-3 sm:p-5">
      <div className="overflow-hidden">
        <div className="flex max-h-[min(70vh,720px)] flex-col overflow-auto overscroll-x-contain">
          <div className="sticky top-0 z-20 flex min-w-max border-b border-[var(--border)] bg-[var(--surface-raised)]">
            <div className="sticky left-0 z-30 w-[min(11rem,42vw)] shrink-0 border-r border-[var(--border)] bg-[var(--surface-raised)] px-2 py-2 text-xs font-medium text-[var(--muted)] sm:w-[min(16rem,40vw)] sm:px-3">
              {t("issues.colTitle")}
            </div>
            <div
              className="relative shrink-0"
              style={{ width: timelineWidth, minWidth: timelineWidth }}
            >
              <div className="flex h-9 border-b border-[var(--border)]">
                {weekMarkers.map((marker) => (
                  <div
                    key={marker.offsetDays}
                    className="border-r border-[var(--border)] px-1 py-1.5 text-[10px] font-medium text-[var(--muted)]"
                    style={{ width: 7 * DAY_WIDTH }}
                  >
                    {format(
                      localDateFromUtcCalendar(marker.weekStart),
                      "MMM d",
                      {
                        locale: dateLocale,
                      },
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {scheduled.length === 0 ? (
            <p className="px-4 py-8 text-center text-[13px] text-[var(--muted)]">
              {t("issues.ganttEmptyScheduled")}
            </p>
          ) : (
            scheduled.map(({ issue, span }) => {
              const layout = barLayout(span, rangeStart, totalDays);
              return (
                <div
                  key={issue.id}
                  className="flex min-w-max border-b border-[var(--border)] last:border-b-0"
                  style={{ minHeight: ROW_HEIGHT }}
                >
                  <div className="sticky left-0 z-10 flex w-[min(11rem,42vw)] shrink-0 items-center border-r border-[var(--border)] bg-[var(--surface-raised)] px-2 py-1 sm:w-[min(16rem,40vw)] sm:px-3">
                    <HoverPrefetchLink
                      href={`/issues/${issue.id}`}
                      className="min-w-0 truncate text-[13px] text-[var(--ink)] hover:underline"
                    >
                      <span className="mr-1.5 font-mono text-[11px] text-[var(--muted)]">
                        {issue.code}
                      </span>
                      {issue.title}
                    </HoverPrefetchLink>
                  </div>
                  <div
                    className="relative shrink-0"
                    style={{ width: timelineWidth, minWidth: timelineWidth }}
                  >
                    {todayOffset >= 0 && todayOffset <= timelineWidth ? (
                      <div
                        className="pointer-events-none absolute inset-y-0 z-[1] w-px bg-[var(--accent)] opacity-60"
                        style={{ left: todayOffset + DAY_WIDTH / 2 }}
                        aria-hidden
                      />
                    ) : null}
                    {layout ? (
                      <Link
                        href={`/issues/${issue.id}`}
                        prefetch
                        className="absolute top-1/2 z-[2] h-5 min-w-[6px] -translate-y-1/2 rounded-sm opacity-90 transition-opacity hover:opacity-100"
                        style={{
                          left: `${layout.leftPct}%`,
                          width: `${Math.max(layout.widthPct, (1 / totalDays) * 100)}%`,
                          backgroundColor: statusBarColor(issue.status),
                        }}
                        title={
                          issue.dueDate
                            ? t("issues.dueDate") + ": " + issue.dueDate
                            : issue.title
                        }
                      />
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {unscheduled.length > 0 ? (
        <details className="group border-t border-[var(--border)] bg-[var(--surface)] px-3 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
            <span className="text-xs font-medium text-[var(--muted)]">
              {t("issues.unscheduledCount", { count: unscheduled.length })}
            </span>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-150 group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <ul className="mt-2 flex flex-wrap gap-2 border-t border-[var(--border)] pt-2">
            {unscheduled.map((issue) => (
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
        </details>
      ) : null}
    </div>
  );
}
