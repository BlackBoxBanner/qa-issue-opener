"use client";

import { UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";

function personInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function AssigneeBadge({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
}) {
  const t = useT();
  const unassigned = !name?.trim();
  const label = unassigned ? t("common.unassigned") : name!.trim();

  return (
    <Badge
      className={cn(
        "max-w-full gap-1.5 bg-[var(--hover)] text-[var(--muted)]",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold",
          unassigned
            ? "bg-[var(--surface)] text-[var(--muted)]"
            : "bg-[var(--surface)] text-[var(--ink)] ring-1 ring-[var(--border)]",
        )}
        aria-hidden
      >
        {unassigned ? (
          <UserRound className="h-2.5 w-2.5" />
        ) : (
          personInitials(label)
        )}
      </span>
      <span className="truncate">{label}</span>
    </Badge>
  );
}

/** Rich option used inside assignee Select menus. */
export function AssigneeOption({
  name,
  unassigned = false,
}: {
  name: string;
  unassigned?: boolean;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
          unassigned
            ? "bg-[var(--hover)] text-[var(--muted)]"
            : "bg-[var(--surface)] text-[var(--ink)] ring-1 ring-[var(--border)]",
        )}
      >
        {unassigned ? (
          <UserRound className="h-3.5 w-3.5" />
        ) : (
          personInitials(name)
        )}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}
