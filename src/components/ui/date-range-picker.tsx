"use client";

import { useMemo, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { enUS, th } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale, useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";

type DateRangePickerProps = {
  id?: string;
  start: string;
  end: string;
  onChange: (range: { start: string; end: string }) => void;
  defaultLengthDays?: number;
  /** When set, one click chooses the start and fills this inclusive length. */
  fixedLengthDays?: number;
  disabled?: boolean;
};

function parseValue(value: string): Date | null {
  if (!value) return null;
  try {
    const date = parseISO(value);
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

function toIso(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function monthWeeks(month: Date): Date[][] {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start, end });
  const rows: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    rows.push(days.slice(i, i + 7));
  }
  return rows;
}

export function DateRangePicker({
  id,
  start,
  end,
  onChange,
  defaultLengthDays,
  fixedLengthDays,
  disabled,
}: DateRangePickerProps) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const startDate = parseValue(start);
  const endDate = parseValue(end);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(startDate ?? new Date());
  const [draftStart, setDraftStart] = useState<Date | null>(null);
  const [hoverDay, setHoverDay] = useState<Date | null>(null);

  const months = useMemo(() => [month, addMonths(month, 1)], [month]);

  const weekdayLabels = useMemo(() => {
    const base = startOfWeek(new Date(), { weekStartsOn: 0 });
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(
        base.getFullYear(),
        base.getMonth(),
        base.getDate() + index,
      );
      return format(day, "EEEEEE", { locale: dateLocale });
    });
  }, [dateLocale]);

  const lockedLength =
    fixedLengthDays && fixedLengthDays > 0 ? fixedLengthDays : null;
  const previewStart =
    lockedLength && hoverDay ? hoverDay : (draftStart ?? startDate);
  const rangeStart = previewStart;
  const rangeEnd = lockedLength
    ? previewStart
      ? addDays(previewStart, lockedLength - 1)
      : endDate
    : draftStart && hoverDay
      ? isBefore(hoverDay, draftStart)
        ? draftStart
        : hoverDay
      : draftStart
        ? draftStart
        : endDate;

  const display =
    startDate && endDate
      ? `${format(startDate, "d MMM yyyy", { locale: dateLocale })} → ${format(endDate, "d MMM yyyy", { locale: dateLocale })}`
      : t("common.pickDateRange");

  function applyStart(day: Date) {
    const nextStart = toIso(day);
    const lengthDays = lockedLength ?? defaultLengthDays;
    const nextEnd =
      lengthDays && lengthDays > 0
        ? toIso(addDays(day, lengthDays - 1))
        : nextStart;
    setDraftStart(lockedLength ? null : day);
    onChange({ start: nextStart, end: nextEnd });
    if (lockedLength) {
      setHoverDay(null);
      setOpen(false);
    }
  }

  function onDayClick(day: Date) {
    if (lockedLength || !draftStart) {
      applyStart(day);
      return;
    }
    if (isBefore(day, draftStart)) {
      applyStart(day);
      return;
    }
    onChange({ start: toIso(draftStart), end: toIso(day) });
    setDraftStart(null);
    setHoverDay(null);
    setOpen(false);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (disabled) return;
        setOpen(next);
        if (next) {
          setMonth(startDate ?? new Date());
          setDraftStart(null);
          setHoverDay(null);
        }
      }}
    >
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-[var(--control-h)] min-h-[var(--control-h)] w-full min-w-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2 text-left text-[13px] outline-none transition-[border-color] duration-150",
            "disabled:cursor-not-allowed disabled:opacity-50",
            startDate && endDate ? "text-[var(--ink)]" : "text-[var(--muted)]",
          )}
        >
          <CalendarDays className="h-4 w-4 shrink-0 text-[var(--muted)]" />
          <span className="min-w-0 flex-1 truncate whitespace-nowrap">
            {display}
          </span>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[min(calc(100vw-2rem),576px)] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-3 shadow-[var(--shadow-overlay)] outline-none"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 min-h-8 min-w-8"
              onClick={() => setMonth((current) => subMonths(current, 1))}
              aria-label={t("common.previousMonth")}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <p className="text-sm font-semibold text-[var(--ink)]">
              {format(month, "MMMM yyyy", { locale: dateLocale })}
              <span className="hidden sm:inline">
                {" – "}
                {format(addMonths(month, 1), "MMMM yyyy", {
                  locale: dateLocale,
                })}
              </span>
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 min-h-8 min-w-8"
              onClick={() => setMonth((current) => addMonths(current, 1))}
              aria-label={t("common.nextMonth")}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {months.map((visibleMonth) => (
              <div key={visibleMonth.toISOString()}>
                <p className="mb-2 text-center text-[12px] font-medium text-[var(--muted)] sm:hidden">
                  {format(visibleMonth, "MMMM yyyy", { locale: dateLocale })}
                </p>
                <div className="mb-1 grid grid-cols-7 gap-1">
                  {weekdayLabels.map((label, index) => (
                    <div
                      key={`${label}-${index}`}
                      className="py-1 text-center text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]"
                    >
                      {label}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {monthWeeks(visibleMonth)
                    .flat()
                    .map((day) => {
                      const inMonth = isSameMonth(day, visibleMonth);
                      const isStart =
                        rangeStart != null && isSameDay(day, rangeStart);
                      const isEnd =
                        rangeEnd != null && isSameDay(day, rangeEnd);
                      const inRange =
                        rangeStart != null &&
                        rangeEnd != null &&
                        isWithinInterval(day, {
                          start: rangeStart,
                          end: rangeEnd,
                        });
                      const isToday = isSameDay(day, new Date());
                      return (
                        <button
                          key={day.toISOString()}
                          type="button"
                          className={cn(
                            "flex h-8 items-center justify-center rounded-md text-sm transition-colors",
                            inMonth
                              ? "text-[var(--ink)]"
                              : "text-[var(--muted)]/50",
                            inRange &&
                              !isStart &&
                              !isEnd &&
                              "bg-[var(--selected)]",
                            isStart || isEnd
                              ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "hover:bg-[var(--hover)]",
                            !isStart &&
                              !isEnd &&
                              isToday &&
                              "ring-1 ring-[var(--border-strong)]",
                          )}
                          aria-label={format(day, "d MMMM yyyy", {
                            locale: dateLocale,
                          })}
                          onMouseEnter={() => setHoverDay(day)}
                          onClick={() => onDayClick(day)}
                        >
                          {format(day, "d")}
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            <p className="text-xs text-[var(--muted)]">
              {lockedLength
                ? t("common.pickRangeStart")
                : draftStart
                  ? t("common.pickRangeEnd")
                  : t("common.pickRangeStart")}
            </p>
            <button
              type="button"
              className="text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
              onClick={() => {
                const today = new Date();
                applyStart(today);
                setMonth(today);
              }}
            >
              {t("common.today")}
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
