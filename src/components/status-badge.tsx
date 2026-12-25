"use client";

import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/locale-provider";
import {
  releaseStatusLabel,
  sprintStatusLabel,
  statusLabel,
  taskStatusLabel,
  testCaseStatusLabel,
  ticketStatusLabel,
} from "@/i18n/labels";
import { markColor } from "@/lib/status-marks";

export function StatusBadge({
  status,
  kind = "issue",
}: {
  status: string;
  kind?: "issue" | "testCase" | "ticket" | "sprint" | "task" | "release";
}) {
  const t = useT();
  const label =
    kind === "testCase"
      ? testCaseStatusLabel(status, t)
      : kind === "ticket"
        ? ticketStatusLabel(status, t)
        : kind === "sprint"
          ? sprintStatusLabel(status, t)
          : kind === "task"
            ? taskStatusLabel(status, t)
            : kind === "release"
              ? releaseStatusLabel(status, t)
        : statusLabel(status, t);
  return <StatusPill label={label} color={markColor(kind, status)} />;
}
