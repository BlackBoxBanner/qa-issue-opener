"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { severityLabel } from "@/i18n/labels";
import { isIssueSeverity, type AppIssueSeverity } from "@/lib/types";
import { cn } from "@/lib/utils";

const styles: Record<AppIssueSeverity, string> = {
  BLOCKER: "bg-[#e8384f] text-white",
  MAJOR: "bg-[#fdab3d] text-white",
  MINOR: "bg-[#579bfc] text-white",
  COSMETIC: "bg-[#87909e] text-white",
};

export function SeverityBadge({
  severity,
}: {
  severity: string | null | undefined;
}) {
  const t = useT();
  if (!severity || !isIssueSeverity(severity)) {
    return (
      <Badge className="bg-[#87909e] text-white">
        {t("issues.severityUnset")}
      </Badge>
    );
  }
  return (
    <Badge className={cn(styles[severity])}>{severityLabel(severity, t)}</Badge>
  );
}