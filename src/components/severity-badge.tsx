"use client";

import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/locale-provider";
import { severityLabel } from "@/i18n/labels";
import { isWorkSeverity } from "@/lib/severity";
import { SEVERITY_MARK } from "@/lib/status-marks";
import { isIssueSeverity } from "@/lib/types";

export function SeverityBadge({
  severity,
}: {
  severity: string | null | undefined;
}) {
  const t = useT();
  if (
    !severity ||
    (!isIssueSeverity(severity) && !isWorkSeverity(severity))
  ) {
    return <StatusPill label={t("issues.severityUnset")} neutral />;
  }
  return (
    <StatusPill
      label={severityLabel(severity, t)}
      color={SEVERITY_MARK[severity]}
    />
  );
}
