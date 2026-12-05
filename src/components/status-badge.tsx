"use client";

import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/locale-provider";
import { statusLabel, testCaseStatusLabel } from "@/i18n/labels";
import { markColor } from "@/lib/status-marks";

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
  return <StatusPill label={label} color={markColor(kind, status)} />;
}
