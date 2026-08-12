import * as React from "react";
import { cn } from "@/lib/utils";

export function Label({
  className,
  required,
  optional,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & {
  required?: boolean;
  optional?: boolean;
}) {
  return (
    <label
      className={cn(
        "inline-flex flex-wrap items-center gap-1.5 text-sm font-medium text-[var(--ink)]",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {required ? (
        <span className="rounded bg-[var(--danger-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--danger)]">
          Required
        </span>
      ) : null}
      {optional && !required ? (
        <span className="rounded bg-[var(--hover)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
          Optional
        </span>
      ) : null}
    </label>
  );
}
