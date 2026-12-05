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
        "flex items-center justify-between gap-3 px-1 py-2 transition-colors",
        href && "hover:bg-[var(--grid-hover)]",
        featured && "bg-[var(--hover)]",
        quiet && "py-1.5",
      )}
    >
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-2 text-[13px] text-[var(--ink)]">
          <span
            aria-hidden
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: accentDot ?? "var(--border-strong)" }}
          />
          <span className="truncate">{label}</span>
        </p>
        {hint ? (
          <p className="truncate pl-3.5 text-[12px] text-[var(--muted)]">{hint}</p>
        ) : null}
      </div>
      <p className="shrink-0 text-[13px] font-medium tabular-nums text-[var(--ink)]">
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

/** Compact count list. `columns` is kept so existing callers still compile. */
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
        "divide-y divide-[var(--border)] border-y border-[var(--border)]",
        className,
      )}
    >
      {children}
    </div>
  );
}
