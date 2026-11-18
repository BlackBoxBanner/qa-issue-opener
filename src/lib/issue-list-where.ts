import { isIssueScope, type AppIssueStatus, type AppRole } from "@/lib/types";

const IN_FLIGHT: AppIssueStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "DEPLOY_PENDING",
  "READY_TO_SHIP",
  "SENT_BACK_TO_QA",
  "REOPENED",
];

export function buildIssueListWhere(params: {
  role: AppRole;
  userId: string;
  scope?: string;
  status?: string;
  area?: string;
}): Record<string, unknown> {
  const { role, userId, scope, status, area } = params;
  const where: Record<string, unknown> = {};

  if (status) where.status = status;
  if (area && isIssueScope(area)) {
    where.scope = area;
  }

  if (scope === "mine" && (role === "QA" || role === "ADMIN")) {
    where.createdById = userId;
  }

  if (scope === "assigned" && (role === "DEVELOPER" || role === "ADMIN")) {
    where.assigneeId = userId;
  }

  if (scope === "needs") {
    if (role === "QA") {
      where.createdById = userId;
      if (!status) where.status = { in: IN_FLIGHT };
    } else {
      if (!status) {
        where.OR = [
          { assigneeId: userId, status: { in: IN_FLIGHT } },
          { assigneeId: null, status: { in: ["OPEN", "REOPENED"] } },
        ];
      } else {
        where.OR = [
          { assigneeId: userId },
          { assigneeId: null, status: { in: ["OPEN", "REOPENED"] } },
        ];
      }
    }
  }

  return where;
}
