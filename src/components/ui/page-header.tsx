import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 border-b border-[var(--border)] pb-3.5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="inline-flex items-center rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium tracking-wide text-[var(--muted)]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[19px] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)] [overflow-wrap:anywhere]">
          {title}
        </h1>
        {description ? (
          <div className="max-w-2xl text-[13px] leading-snug text-[var(--muted)] [overflow-wrap:anywhere]">
            {description}
          </div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
