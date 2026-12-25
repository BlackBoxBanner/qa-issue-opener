"use client";

import type { ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function SettingsSection({
  title,
  description,
  aside,
  footer,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 sm:px-5">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-[13px] font-semibold leading-snug text-[var(--ink)]">
            {title}
          </h2>
          {description ? (
            <p className="max-w-2xl text-[12px] leading-relaxed text-[var(--muted)]">
              {description}
            </p>
          ) : null}
        </div>
        {aside ? (
          <div className="flex shrink-0 items-center gap-2">{aside}</div>
        ) : null}
      </div>
      <div className="divide-y divide-[var(--border)]">{children}</div>
      {footer ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

export function SettingsRow({
  label,
  description,
  htmlFor,
  dirty,
  dirtyLabel,
  children,
  align = "center",
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  htmlFor?: string;
  dirty?: boolean;
  dirtyLabel?: string;
  children: ReactNode;
  align?: "center" | "start";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,320px)] sm:gap-8 sm:px-5",
        align === "center" ? "sm:items-center" : "sm:items-start",
        className,
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {htmlFor ? (
            <label
              htmlFor={htmlFor}
              className="text-[13px] font-medium leading-snug text-[var(--ink)]"
            >
              {label}
            </label>
          ) : (
            <span className="text-[13px] font-medium leading-snug text-[var(--ink)]">
              {label}
            </span>
          )}
          {dirty ? (
            <span className="rounded-[var(--radius-chip)] bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--warning-ink)]">
              {dirtyLabel ?? "Unsaved"}
            </span>
          ) : null}
        </div>
        {description ? (
          <p className="max-w-prose text-[12px] leading-relaxed text-[var(--muted)]">
            {description}
          </p>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function SettingsToggleRow({
  label,
  description,
  control,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  control: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-6 px-4 py-3.5 sm:px-5",
        className,
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <p className="text-[13px] font-medium leading-snug text-[var(--ink)]">
          {label}
        </p>
        {description ? (
          <p className="max-w-prose text-[12px] leading-relaxed text-[var(--muted)]">
            {description}
          </p>
        ) : null}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

export type SettingsTabOption<T extends string> = {
  id: T;
  label: string;
  badge?: string | number;
};

export function SettingsTabs<T extends string>({
  tabs,
  value,
  onValueChange,
  ariaLabel,
}: {
  tabs: Array<SettingsTabOption<T>>;
  value: T;
  onValueChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="-mx-1 flex gap-1 overflow-x-auto border-b border-[var(--border)] px-1"
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`settings-tab-${tab.id}`}
            aria-selected={active}
            aria-controls={`settings-panel-${tab.id}`}
            onClick={() => onValueChange(tab.id)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2.5 text-[13px] font-medium outline-none transition-colors duration-150",
              "focus-visible:ring-2 focus-visible:ring-[var(--focus)]/30 focus-visible:ring-inset",
              active
                ? "text-[var(--ink)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]",
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined ? (
              <span
                className={cn(
                  "rounded-[var(--radius-chip)] px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none",
                  active
                    ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                    : "bg-[var(--surface)] text-[var(--muted)]",
                )}
              >
                {tab.badge}
              </span>
            ) : null}
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 h-[2px] transition-colors duration-150",
                active ? "bg-[var(--primary)]" : "bg-transparent",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export function SaveStateBadge({
  state,
  savingLabel,
  savedLabel,
  idleLabel,
}: {
  state: "idle" | "saving" | "saved";
  savingLabel: string;
  savedLabel: string;
  idleLabel: string;
}) {
  if (state === "saving") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
        {savingLabel}
      </span>
    );
  }
  if (state === "saved") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--success)]">
        <Check className="h-3 w-3" aria-hidden />
        {savedLabel}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
      {idleLabel}
    </span>
  );
}
