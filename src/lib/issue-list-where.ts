import { bangkokTodayDate } from "@/lib/bangkok-calendar";
import { dueListFilterRange, type DueListFilter } from "@/lib/due-buckets";
import {
  ASSIGNEE_UNASSIGNED,
  parseAreaFilterParam,
  parseAssigneeFilterParam,
  parseDueFilterParam,
  parseSeverityFilterParam,
  parseStatusFilterParam,
  SEVERITY_UNSET,
} from "@/lib/issue-list-filters";
import type { AppIssueStatus, AppRole } from "@/lib/types";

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

function dueBucketClause(filter: DueListFilter): Record<string, unknown> {
  if (filter === "overdue") {
    return {
      AND: [
        { dueDate: { lt: bangkokTodayDate() } },
        { status: { notIn: ["RESOLVED", "CLOSED"] as AppIssueStatus[] } },
      ],
    };
  }
  const range = dueListFilterRange(filter);
  if (range.isNull) return { dueDate: null };
  if (range.equals) return { dueDate: range.equals };
  if (range.lt) return { dueDate: { lt: range.lt } };
  if (range.gte != null && range.lte != null) {
    return { dueDate: { gte: range.gte, lte: range.lte } };
  }
  if (range.gte != null) return { dueDate: { gte: range.gte } };
  return {};
}

export function buildIssueListWhere(params: {
  role: AppRole;
  userId: string;
  scope?: string;
  status?: string | string[];
  area?: string | string[];
  q?: string;
  severity?: string | string[];
  assignee?: string | string[];
  due?: string | string[];
}): Record<string, unknown> {
  const { role, userId, scope } = params;
  const where: Record<string, unknown> = {};

  const statuses = parseStatusFilterParam(params.status);
  const areas = parseAreaFilterParam(params.area);
  const severities = parseSeverityFilterParam(params.severity);
  const assignees = parseAssigneeFilterParam(params.assignee);
  const dues = parseDueFilterParam(params.due);

  if (statuses.length === 1) {
    where.status = statuses[0];
  } else if (statuses.length > 1) {
    where.status = { in: statuses };
  }

  if (areas.length === 1) {
    where.scope = areas[0];
  } else if (areas.length > 1) {
    where.scope = { in: areas };
  }

  const severityUnset = severities.includes(SEVERITY_UNSET);
  const severityValues = severities.filter((s) => s !== SEVERITY_UNSET);
  if (severityUnset && severityValues.length === 0) {
    where.severity = null;
  } else if (!severityUnset && severityValues.length === 1) {
    where.severity = severityValues[0];
  } else if (!severityUnset && severityValues.length > 1) {
    where.severity = { in: severityValues };
  } else if (severityUnset && severityValues.length > 0) {
    mergeAnd(where, {
      OR: [
        { severity: null },
        severityValues.length === 1
          ? { severity: severityValues[0] }
          : { severity: { in: severityValues } },
      ],
    });
  }

  const assigneeIds = assignees.filter((a) => a !== ASSIGNEE_UNASSIGNED);
  const includeUnassigned = assignees.includes(ASSIGNEE_UNASSIGNED);

  if (scope !== "assigned") {
    if (includeUnassigned && assigneeIds.length === 0) {
      where.assigneeId = null;
    } else if (!includeUnassigned && assigneeIds.length === 1) {
      where.assigneeId = assigneeIds[0];
    } else if (!includeUnassigned && assigneeIds.length > 1) {
      where.assigneeId = { in: assigneeIds };
    } else if (includeUnassigned && assigneeIds.length > 0) {
      mergeAnd(where, {
        OR: [
          { assigneeId: null },
          assigneeIds.length === 1
            ? { assigneeId: assigneeIds[0] }
            : { assigneeId: { in: assigneeIds } },
        ],
      });
    }
  }

  if (scope === "mine" && (role === "QA" || role === "ADMIN")) {
    where.createdById = userId;
  }

  if (scope === "assigned" && (role === "DEVELOPER" || role === "ADMIN")) {
    where.assigneeId = userId;
  }

  if (scope === "needs") {
    const hasExplicitStatus = statuses.length > 0;
    if (role === "QA") {
      where.createdById = userId;
      if (!hasExplicitStatus) where.status = { in: IN_FLIGHT };
    } else if (!hasExplicitStatus) {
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

  if (dues.length === 1) {
    mergeAnd(where, dueBucketClause(dues[0]));
  } else if (dues.length > 1) {
    mergeAnd(where, { OR: dues.map((due) => dueBucketClause(due)) });
  }

  const q = params.q?.trim();
  if (q) {
    mergeAnd(where, {
      OR: [
        { title: { contains: q, mode: "insensitive" as const } },
        { code: { contains: q } },
        { id: q },
      ],
    });
  }

  return where;
}