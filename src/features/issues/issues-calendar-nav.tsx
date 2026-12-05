"use client";

import Link from "next/link";
import { format } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useLocale, useT } from "@/i18n/locale-provider";
import { buildIssuesHref, type IssuesFilterBase } from "@/lib/issues-list-href";
import {
  formatMonthParam,
  parseMonthParam,
  shiftMonth,
} from "@/lib/issue-timeline";
import { cn } from "@/lib/utils";

export function IssuesCalendarHeaderNav({
  filterBase,
  monthParam,
}: {
  filterBase: IssuesFilterBase;
  monthParam?: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const { year, month } = parseMonthParam(monthParam);
  const monthLabel = format(new Date(year, month, 1), "MMMM yyyy", {
    locale: dateLocale,
  });
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  const btnClass = cn(
    buttonVariants({ variant: "outline", size: "sm" }),
    "h-8 min-h-8 flex-1 gap-1 px-2 sm:h-7 sm:min-h-7 sm:flex-none sm:px-2.5",
  );

  return (
    <div className="flex w-full min-w-0 basis-full flex-col gap-2 sm:ml-auto sm:w-auto sm:basis-auto sm:flex-row sm:items-center sm:gap-2 lg:basis-auto">
      <span className="hidden text-xs text-[var(--muted)] sm:inline">·</span>
      <span className="text-xs font-medium text-[var(--ink)] sm:truncate">
        {monthLabel}
      </span>
      <div className="flex w-full gap-1.5 sm:w-auto">
        <Link
          href={buildIssuesHref(filterBase, {
            view: "calendar",
            month: formatMonthParam(prev.year, prev.month),
          })}
          prefetch
          className={btnClass}
          aria-label={t("issues.calendarPrevMonth")}
        >
          <ChevronLeft className="h-4 w-4 shrink-0 sm:hidden" aria-hidden />
          <span className="hidden sm:inline">
            {t("issues.calendarPrevMonth")}
          </span>
        </Link>
        <Link
          href={buildIssuesHref(filterBase, {
            view: "calendar",
            month: formatMonthParam(next.year, next.month),
          })}
          prefetch
          className={btnClass}
          aria-label={t("issues.calendarNextMonth")}
        >
          <span className="hidden sm:inline">
            {t("issues.calendarNextMonth")}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 sm:hidden" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
