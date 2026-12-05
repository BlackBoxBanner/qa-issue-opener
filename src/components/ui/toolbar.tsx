import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Toolbar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 border-b border-[var(--border)] py-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
