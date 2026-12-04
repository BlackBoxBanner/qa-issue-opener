import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      "flex h-[var(--control-h)] min-h-[var(--control-h)] w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2.5 py-1.5 text-base text-[var(--ink)] placeholder:text-[var(--muted)] outline-none transition-[border-color,box-shadow] duration-150 focus:outline-none focus-visible:border-[var(--focus)] focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25 disabled:cursor-not-allowed disabled:opacity-50 sm:text-[13px]",
      className,
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input";
