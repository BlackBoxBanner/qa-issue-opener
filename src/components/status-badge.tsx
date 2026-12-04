"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/locale-provider";
import { statusLabel, testCaseStatusLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  OPEN: "bg-[#87909e] text-white",
  IN_PROGRESS: "bg-[#7b68ee] text-white",
  DEPLOY_PENDING: "bg-[#fdab3d] text-white",
  READY_TO_SHIP: "bg-[#579bfc] text-white",
  SENT_BACK_TO_QA: "bg-[#f5c542] text-[#292d34]",
  RESOLVED: "bg-[#2ecd6f] text-white",
  CLOSED: "bg-[#64748b] text-white",
  REOPENED: "bg-[#e8384f] text-white",
  NOT_RUN: "bg-[#87909e] text-white",
  PASS: "bg-[#2ecd6f] text-white",
  WARNING: "bg-[#f5c542] text-[#292d34]",
  FAIL: "bg-[#e8384f] text-white",
  SKIP: "bg-[#64748b] text-white",
  BLOCKED: "bg-[#e8384f] text-white",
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
        styles[status] ?? "bg-[#87909e] text-white",
      )}
    >
      {label}
    </Badge>
  );
}