import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Structured form card matching the workspace panel system:
 * tinted header (optional step badge + icon + title + hint), padded body,
 * and tinted footer bar for primary/secondary actions.
 */
export function FormCardHeader({
  title,
  description,
  icon,
  stepLabel,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  stepLabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3.5",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        {stepLabel ? (
          <span className="inline-flex shrink-0 items-center rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
            {stepLabel}
          </span>
        ) : icon ? (
          <span className="shrink-0 text-[var(--primary)]" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <h2 className="text-[13px] font-semibold text-[var(--ink)]">{title}</h2>
      </div>
      {description ? (
        <p className="mt-0.5 text-[12px] text-[var(--muted)]">{description}</p>
      ) : null}
    </div>
  );
}

export function FormCardBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("space-y-5 p-5", className)}>{children}</div>;
}

export function FormCardFooter({
  hint,
  children,
  className,
}: {
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3",
        className,
      )}
    >
      {hint ? (
        <p className="text-[12px] text-[var(--muted)]">{hint}</p>
      ) : (
        <span />
      )}
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function formCardClassName(className?: string) {
  return cn(
    "overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]",
    className,
  );
}
