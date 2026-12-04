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
        "flex h-full min-h-[5.5rem] flex-col justify-between rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-3 transition-colors duration-150 ease-out",
        href && "hover:bg-[var(--grid-hover)]",
        featured &&
          "border-[var(--primary)]/40 bg-[color-mix(in_srgb,var(--primary)_6%,var(--panel))]",
        quiet && "min-h-[4.5rem]",
      )}
    >
      {accentDot ? (
        <span
          className="mb-2 h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: accentDot }}
          aria-hidden
        />
      ) : (
        <span
          className="mb-2 h-2 w-2 shrink-0 rounded-full bg-[var(--border-strong)]"
          aria-hidden
        />
      )}
      <div className="space-y-0.5">
        <p
          className={cn(
            "font-semibold tabular-nums tracking-tight text-[var(--ink)]",
            quiet ? "text-lg" : "text-2xl",
          )}
        >
          {value}
        </p>
        <p className="text-[13px] font-medium text-[var(--ink)]">{label}</p>
        {hint ? (
          <p className="text-[11px] text-[var(--muted)]">{hint}</p>
        ) : null}
      </div>
    </div>
  );
  if (!href) return body;
  return (
    <HoverPrefetchLink href={href} className="block h-full min-w-0">
      {body}
    </HoverPrefetchLink>
  );
}

/** Grid of stat cards with consistent gap (ClickUp-style). */
export function BorderedGrid({
  children,
  className,
  columns = 3,
}: {
  children: ReactNode;
  className?: string;
  columns?: 2 | 3 | 4;
}) {
  const colClass =
    columns === 4
      ? "grid-cols-2 lg:grid-cols-4"
      : columns === 2
        ? "grid-cols-2"
        : "grid-cols-2 sm:grid-cols-3";
  return (
    <div className={cn("grid gap-2", colClass, className)}>{children}</div>
  );
}