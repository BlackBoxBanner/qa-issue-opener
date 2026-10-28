"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { severityLabel } from "@/i18n/labels";
import { isIssueSeverity, type AppIssueSeverity } from "@/lib/types";
import { cn } from "@/lib/utils";

const styles: Record<AppIssueSeverity, string> = {
  BLOCKER: "bg-[var(--primary)] font-semibold text-[var(--primary-fg)]",
  MAJOR:
    "bg-[var(--warning-soft)] font-semibold text-[var(--warning-ink)] ring-1 ring-[var(--border-strong)]",
  MINOR: "bg-[var(--hover)] text-[var(--ink)] ring-1 ring-[var(--border)]",
  COSMETIC: "bg-transparent text-[var(--muted)] ring-1 ring-[var(--border)]",
};

export function SeverityBadge({
  severity,
}: {
  severity: string | null | undefined;
}) {
  const t = useT();
  if (!severity || !isIssueSeverity(severity)) {
    return (
      <Badge className="bg-transparent text-[var(--muted)] ring-1 ring-[var(--border)]">
        {t("issues.severityUnset")}
      </Badge>
    );
  }
  return (
    <Badge className={cn(styles[severity])}>{severityLabel(severity, t)}</Badge>
  );
}
