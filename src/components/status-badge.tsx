"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { statusLabel, testCaseStatusLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  OPEN: "bg-[var(--hover)] text-[var(--ink)] ring-1 ring-[var(--border)]",
  IN_PROGRESS: "bg-[var(--accent)] font-semibold text-[var(--accent-fg)]",
  DEPLOY_PENDING:
    "bg-[var(--surface)] text-[var(--ink)] ring-1 ring-dashed ring-[var(--border-strong)]",
  READY_TO_SHIP: "bg-[var(--primary)] text-[var(--primary-fg)]",
  SENT_BACK_TO_QA:
    "bg-[var(--warning-soft)] font-semibold text-[var(--warning-ink)] ring-1 ring-[var(--border-strong)]",
  RESOLVED: "bg-[var(--success-soft)] text-[var(--success)]",
  CLOSED: "bg-transparent text-[var(--muted)] ring-1 ring-[var(--border)]",
  REOPENED:
    "bg-[var(--selected)] font-semibold text-[var(--ink)] ring-1 ring-[var(--primary)]/25",
  NOT_RUN: "bg-transparent text-[var(--muted)] ring-1 ring-[var(--border)]",
  PASS: "bg-[var(--success-soft)] text-[var(--success)]",
  WARNING:
    "bg-[var(--warning-soft)] font-semibold text-[var(--warning-ink)] ring-1 ring-[var(--border-strong)]",
  FAIL: "bg-[var(--danger)] font-semibold text-[var(--primary-fg)]",
  SKIP: "bg-[var(--hover)] text-[var(--muted)] ring-1 ring-[var(--border)]",
  BLOCKED:
    "bg-[var(--selected)] font-semibold text-[var(--ink)] ring-1 ring-[var(--primary)]/25",
};

export function StatusBadge({
  status,
  kind = "issue",
}: {
  status: string;
  kind?: "issue" | "testCase";
}) {
  const t = useT();
  const label =
    kind === "testCase"
      ? testCaseStatusLabel(status, t)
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
