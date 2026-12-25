import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-panel)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 px-6 py-10 text-center",
        className,
      )}
    >
      {icon ? (
        <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--muted)]">
          {icon}
        </div>
      ) : null}
      <p className="text-[13px] font-semibold text-[var(--ink)]">{title}</p>
      {description ? (
        <p className="mx-auto mt-1 max-w-md text-[13px] text-[var(--muted)]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
