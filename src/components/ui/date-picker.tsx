"use client";

import { useMemo, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { enUS, th } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale, useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";

type DatePickerProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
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

export function DatePicker({
  id,
  value,
  onChange,
  placeholder,
  disabled,
  clearable = true,
}: DatePickerProps) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const selected = parseValue(value);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(selected ?? new Date());

  const weeks = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 0 });
    const days = eachDayOfInterval({ start, end });
    const rows: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      rows.push(days.slice(i, i + 7));
    }
    return rows;
  }, [month]);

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

  const display =
    selected != null
      ? format(selected, "d MMM yyyy", { locale: dateLocale })
      : (placeholder ?? t("common.pickDate"));

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (disabled) return;
        setOpen(next);
        if (next) setMonth(selected ?? new Date());
      }}
    >
      <div className="relative flex gap-1">
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={cn(
              "flex h-[var(--control-h)] min-h-[var(--control-h)] w-full min-w-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2 text-left text-[13px] outline-none transition-[border-color] duration-150",
              "disabled:cursor-not-allowed disabled:opacity-50",
              selected ? "text-[var(--ink)]" : "text-[var(--muted)]",
            )}
          >
            <CalendarDays className="h-4 w-4 shrink-0 text-[var(--muted)]" />
            <span className="min-w-0 flex-1 truncate whitespace-nowrap">
              {display}
            </span>
          </button>
        </Popover.Trigger>
        {clearable && selected ? (
          <button
            type="button"
            className="inline-flex h-[var(--control-h)] w-[var(--control-h)] shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
            onClick={() => onChange("")}
            disabled={disabled}
            aria-label={t("common.clearDate")}
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[288px] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-3 shadow-[var(--shadow-overlay)] outline-none"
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
            {weeks.flat().map((day) => {
              const inMonth = isSameMonth(day, month);
              const isSelected = selected != null && isSameDay(day, selected);
              const isToday = isSameDay(day, new Date());
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  className={cn(
                    "flex h-8 items-center justify-center rounded-md text-sm transition-colors",
                    inMonth ? "text-[var(--ink)]" : "text-[var(--muted)]/50",
                    isSelected
                      ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "hover:bg-[var(--hover)]",
                    !isSelected &&
                      isToday &&
                      "ring-1 ring-[var(--border-strong)]",
                  )}
                  onClick={() => {
                    onChange(format(day, "yyyy-MM-dd"));
                    setOpen(false);
                  }}
                >
                  {format(day, "d")}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            <button
              type="button"
              className="text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
              onClick={() => {
                const today = new Date();
                onChange(format(today, "yyyy-MM-dd"));
                setMonth(today);
                setOpen(false);
              }}
            >
              {t("common.today")}
            </button>
            {clearable ? (
              <button
                type="button"
                className="text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                {t("common.clearDate")}
              </button>
            ) : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
