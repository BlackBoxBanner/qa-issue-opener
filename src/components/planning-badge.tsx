"use client";

import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/locale-provider";
import type { BacklogPlanningState } from "@/lib/backlog-progress";

const PLANNING_MARK: Record<BacklogPlanningState, string> = {
  unplanned: "var(--mark-open)",
  ready: "var(--mark-deploy)",
  in_sprint: "var(--mark-progress)",
  done: "var(--mark-resolved)",
};

export function PlanningBadge({
  state,
  sprintName,
}: {
  state: BacklogPlanningState;
  sprintName?: string | null;
}) {
  const t = useT();
  const label =
    state === "in_sprint" && sprintName
      ? sprintName
      : t(`backlog.planning.${state}`);
  return <StatusPill label={label} color={PLANNING_MARK[state]} />;
}
