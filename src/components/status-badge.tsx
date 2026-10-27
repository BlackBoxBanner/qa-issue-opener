"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { featureRequestStatusLabel, statusLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";

/** Monochrome status chips — weight/contrast only, no hue. */
const styles: Record<string, string> = {
  OPEN: "bg-[var(--hover)] text-[var(--ink)] ring-1 ring-[var(--border)]",
  IN_PROGRESS:
    "bg-[var(--selected)] font-semibold text-[var(--ink)] ring-1 ring-[var(--border-strong)]",
  IN_TESTING:
    "bg-[var(--selected)] font-semibold text-[var(--ink)] ring-1 ring-[var(--border-strong)]",
  DEPLOY_PENDING:
    "bg-[var(--surface)] text-[var(--ink)] ring-1 ring-dashed ring-[var(--border-strong)]",
  READY_TO_SHIP:
    "bg-[var(--ink)] text-[var(--primary-fg)]",
  RESOLVED: "bg-[var(--hover)] text-[var(--muted)]",
  DONE: "bg-[var(--hover)] text-[var(--muted)]",
  FAILED: "bg-[var(--ink)] font-semibold text-[var(--primary-fg)]",
  CLOSED: "bg-transparent text-[var(--muted)] ring-1 ring-[var(--border)]",
  CANCELLED: "bg-transparent text-[var(--muted)] ring-1 ring-[var(--border)]",
  REOPENED:
    "bg-[var(--selected)] font-semibold text-[var(--ink)] ring-1 ring-[var(--ink)]/25",
};

export function StatusBadge({
  status,
  kind = "issue",
}: {
  status: string;
  kind?: "issue" | "featureRequest";
}) {
  const t = useT();
  const label =
    kind === "featureRequest"
      ? featureRequestStatusLabel(status, t)
      : statusLabel(status, t);
  return (
    <Badge
      className={cn(
        "truncate",
        styles[status] ?? "bg-[var(--hover)] text-[var(--muted)]",
      )}
    >
      {label}
    </Badge>
  );
}
