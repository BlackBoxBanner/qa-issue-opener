"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { featureRequestStatusLabel, statusLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  OPEN: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  IN_PROGRESS: "bg-amber-500/15 text-amber-900 dark:text-amber-300",
  IN_TESTING: "bg-amber-500/15 text-amber-900 dark:text-amber-300",
  DEPLOY_PENDING: "bg-orange-500/15 text-orange-900 dark:text-orange-300",
  READY_TO_SHIP: "bg-indigo-500/15 text-indigo-900 dark:text-indigo-300",
  RESOLVED: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  DONE: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  FAILED: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
  CLOSED: "bg-[var(--hover)] text-[var(--muted)]",
  CANCELLED: "bg-[var(--hover)] text-[var(--muted)]",
  REOPENED: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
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
    <Badge className={cn(styles[status] ?? "bg-[var(--hover)] text-[var(--muted)]")}>
      {label}
    </Badge>
  );
}
