"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { severityLabel } from "@/i18n/labels";
import { isIssueSeverity, type AppIssueSeverity } from "@/lib/types";
import { cn } from "@/lib/utils";

const styles: Record<AppIssueSeverity, string> = {
  BLOCKER: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
  MAJOR: "bg-amber-500/15 text-amber-900 dark:text-amber-300",
  MINOR: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  COSMETIC: "bg-[var(--hover)] text-[var(--muted)]",
};

export function SeverityBadge({
  severity,
}: {
  severity: string | null | undefined;
}) {
  const t = useT();
  if (!severity || !isIssueSeverity(severity)) {
    return (
      <Badge className="bg-[var(--hover)] text-[var(--muted)]">
        {t("issues.severityUnset")}
      </Badge>
    );
  }
  return (
    <Badge className={cn(styles[severity])}>{severityLabel(severity, t)}</Badge>
  );
}
