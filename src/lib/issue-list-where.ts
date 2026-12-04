import {
  isIssueScope,
  isIssueSeverity,
  type AppIssueStatus,
  type AppRole,
} from "@/lib/types";

const IN_FLIGHT: AppIssueStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "DEPLOY_PENDING",
  "READY_TO_SHIP",
  "SENT_BACK_TO_QA",
  "REOPENED",
];

function mergeAnd(
  where: Record<string, unknown>,
  clause: Record<string, unknown>,
) {
  if (where.OR) {
    const and = Array.isArray(where.AND) ? [...where.AND] : [];
    and.push({ OR: where.OR }, clause);
    delete where.OR;
    where.AND = and;
    return;
  }
  const existingAnd = Array.isArray(where.AND) ? where.AND : [];
  where.AND = [...existingAnd, clause];
}

export function buildIssueListWhere(params: {
  role: AppRole;
  userId: string;
  scope?: string;
  status?: string;
  area?: string;
  q?: string;
  severity?: string;
  assignee?: string;
}): Record<string, unknown> {
  const { role, userId, scope, status, area, severity, assignee } = params;
  const where: Record<string, unknown> = {};

  if (status) where.status = status;
  if (area && isIssueScope(area)) {
    where.scope = area;
  }

  if (severity === "unset") {
    where.severity = null;
  } else if (severity && isIssueSeverity(severity)) {
    where.severity = severity;
  }

  if (assignee === "unassigned") {
    where.assigneeId = null;
  } else if (assignee) {
    where.assigneeId = assignee;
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

  const q = params.q?.trim();
  if (q) {
    mergeAnd(where, {
      OR: [
        { title: { contains: q, mode: "insensitive" as const } },
        // Short codes are case-sensitive (a001 ≠ A001).
        { code: { contains: q } },
        { id: q },
      ],
    });
  }

  return where;
}
