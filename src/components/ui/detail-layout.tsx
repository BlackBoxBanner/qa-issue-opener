import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Jira-inspired two-column detail shell:
 * primary work/description/forms on the left, sticky Details metadata panel on the right.
 */
export function DetailLayout({
  main,
  sidebar,
  className,
}: {
  main: ReactNode;
  sidebar: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px] lg:items-start",
        className,
      )}
    >
      <div className="min-w-0 space-y-5">{main}</div>
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-4">{sidebar}</aside>
    </div>
  );
}

export function DetailCard({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]",
        className,
      )}
    >
      {title ? (
        <h2 className="border-b border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
          {title}
        </h2>
      ) : null}
      <div className="divide-y divide-[var(--border)] px-3.5">{children}</div>
    </section>
  );
}

export function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2 py-2.5 text-[13px]">
      <dt className="text-[12px] font-medium text-[var(--muted)]">{label}</dt>
      <dd className="min-w-0 text-[var(--ink)]">{children}</dd>
    </div>
  );
}
