import type { ReactNode } from "react";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { cn } from "@/lib/utils";

export function ActionCountTile({
  label,
  value,
  hint,
  href,
  featured = false,
  quiet = false,
  accentDot,
}: {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  featured?: boolean;
  quiet?: boolean;
  accentDot?: string;
}) {
  const body = (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-3 py-2.5 transition-colors",
        href && "hover:bg-[var(--grid-hover)]",
        featured && "bg-[var(--primary-soft)]/50",
        quiet && "py-2",
      )}
    >
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-[var(--ink)]">
          <span
            aria-hidden
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: accentDot ?? "var(--border-strong)" }}
          />
          <span className="truncate">{label}</span>
        </p>
        {hint ? (
          <p className="truncate pl-4 text-[12px] text-[var(--muted)]">{hint}</p>
        ) : null}
      </div>
      <p className="shrink-0 rounded-[var(--radius-chip)] bg-[var(--surface)] px-2 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--ink)]">
        {value}
      </p>
    </div>
  );
  if (!href) return body;
  return (
    <HoverPrefetchLink href={href} className="block min-w-0">
      {body}
    </HoverPrefetchLink>
  );
}

/** Clean bordered count list. `columns` is kept so existing callers still compile. */
export function BorderedGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  columns?: 2 | 3 | 4;
}) {
  return (
    <div
      className={cn(
        "divide-y divide-[var(--border)] overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]",
        className,
      )}
    >
      {children}
    </div>
  );
}
