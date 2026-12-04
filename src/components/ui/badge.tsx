import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center overflow-hidden rounded-[var(--radius-chip)] px-1.5 py-0.5 text-[11px] font-semibold leading-tight",
        className,
      )}
      {...props}
    />
  );
}
