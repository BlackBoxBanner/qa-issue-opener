import {
  ASSIGNEE_UNASSIGNED,
  SEVERITY_UNSET,
  dedupeTokens,
  parseAssigneeFilterParam,
  parseSearchParamTokens,
  parseStatusFilterParam,
} from "@/lib/issue-list-filters";
import { LEGACY_DONE_ISSUE_STATUSES } from "@/lib/backlog-progress";
import {
  EPIC_NONE_KEY,
  RELEASE_NONE_KEY,
  SCOPE_NONE_KEY,
  parseBacklogGroupBy,
  parseBacklogLaneBy,
  parseBacklogPlanningFilter,
  parseBacklogSort,
  parseBacklogView,
  type BacklogGroupBy,
  type BacklogLaneBy,
  type BacklogPlanningFilter,
  type BacklogSort,
  type BacklogViewMode,
} from "@/lib/backlog-views";
import { isWorkSeverity, type WorkSeverity } from "@/lib/severity";
import { isIssueScope, type AppIssueScope, type AppIssueStatus } from "@/lib/types";

export type BacklogKindFilter = "PBI" | "BUG";

export function parseBacklogSeverityFilterParam(
  value: string | string[] | undefined,
): Array<WorkSeverity | typeof SEVERITY_UNSET> {
  return dedupeTokens(parseSearchParamTokens(value)).filter(
    (token): token is WorkSeverity | typeof SEVERITY_UNSET =>
      token === SEVERITY_UNSET || isWorkSeverity(token),
  );
}

export function parseBacklogScopeFilterParam(
  value: string | string[] | undefined,
): Array<AppIssueScope | typeof SCOPE_NONE_KEY> {
  return dedupeTokens(parseSearchParamTokens(value)).filter(
    (token): token is AppIssueScope | typeof SCOPE_NONE_KEY =>
      token === SCOPE_NONE_KEY || isIssueScope(token),
  );
}

export function parseBacklogIdFilterParam(
  value: string | string[] | undefined,
): string[] {
  return dedupeTokens(parseSearchParamTokens(value)).filter(
    (token) => token.length > 0,
  );
}

export function backlogStatusHref(status: string): string {
  return `/backlog?status=${encodeURIComponent(status)}`;
}

export type BacklogListFilterParams = {
  kind?: string;
  planning?: string;
  status?: string;
  severity?: string;
  assignee?: string;
  scope?: string;
  epic?: string;
  release?: string;
  q?: string;
  sort?: string;
  groupBy?: string;
  view?: string;
  laneBy?: string;
};

export function backlogListPath(
  projectId: string,
  filters: BacklogListFilterParams = {},
): string {
  const query = backlogListSearchString(filters);
  return `/projects/${projectId}/backlog${query}`;
}

/** Query string for `/backlog`, `/projects/[id]/backlog`, and `/issues` redirects. */
export function backlogListSearchString(sp: {
  status?: string | string[];
  kind?: string | string[];
  planning?: string | string[];
  severity?: string | string[];
  assignee?: string | string[];
  scope?: string | string[];
  epic?: string | string[];
  release?: string | string[];
  q?: string | string[];
  sort?: string | string[];
  groupBy?: string | string[];
  view?: string | string[];
  laneBy?: string | string[];
}): string {
  const q = new URLSearchParams();

  const statuses = parseStatusFilterParam(sp.status);
  if (statuses.length > 0) q.set("status", statuses.join(","));

  const kind = Array.isArray(sp.kind) ? sp.kind[0] : sp.kind;
  if (kind === "PBI" || kind === "BUG") q.set("kind", kind);

  const planning = parseBacklogPlanningFilter(sp.planning);
  if (planning) q.set("planning", planning);

  const severities = parseBacklogSeverityFilterParam(sp.severity);
  if (severities.length > 0) q.set("severity", severities.join(","));

  const assignees = parseAssigneeFilterParam(sp.assignee);
  if (assignees.length > 0) q.set("assignee", assignees.join(","));

  const scopes = parseBacklogScopeFilterParam(sp.scope);
  if (scopes.length > 0) q.set("scope", scopes.join(","));

  const epics = parseBacklogIdFilterParam(sp.epic);
  if (epics.length > 0) q.set("epic", epics.join(","));

  const releases = parseBacklogIdFilterParam(sp.release);
  if (releases.length > 0) q.set("release", releases.join(","));

  const search = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  if (search?.trim()) q.set("q", search.trim());

  const sort = parseBacklogSort(sp.sort);
  if (sort !== "rank") q.set("sort", sort);

  const groupBy = parseBacklogGroupBy(sp.groupBy);
  if (groupBy !== "none") q.set("groupBy", groupBy);

  const view = parseBacklogView(sp.view);
  if (view !== "table") q.set("view", view);

  const laneBy = parseBacklogLaneBy(sp.laneBy);
  if (laneBy !== "sprint") q.set("laneBy", laneBy);

  const query = q.toString();
  return query ? `?${query}` : "";
}

/**
 * Master backlog (unplanned) unless a status or explicit planning filter is
 * set — then include matching in-sprint/done items so dashboard tiles and
 * cross-sprint views work as expected.
 */
export function backlogListWhere(input: {
  projectId: string;
  kind?: BacklogKindFilter;
  planning?: BacklogPlanningFilter;
  epicId?: string;
  epicIds?: string[];
  releaseIds?: string[];
  statuses?: AppIssueStatus[];
  severities?: Array<WorkSeverity | typeof SEVERITY_UNSET>;
  assigneeIds?: string[];
  scopes?: Array<AppIssueScope | typeof SCOPE_NONE_KEY>;
  q?: string;
}) {
  const statuses = input.statuses ?? [];
  const severities = input.severities ?? [];
  const assigneeIds = input.assigneeIds ?? [];
  const scopes = input.scopes ?? [];
  const releaseIds = input.releaseIds ?? [];
  const epicIds =
    input.epicIds && input.epicIds.length > 0
      ? input.epicIds
      : input.epicId
        ? parseBacklogIdFilterParam(input.epicId)
        : [];
  const trimmedQ = input.q?.trim();

  const andClauses: Record<string, unknown>[] = [];

  if (input.planning === "unplanned") {
    andClauses.push({ sprintId: null });
  } else if (input.planning === "in_sprint") {
    andClauses.push({ sprintId: { not: null } });
  } else if (input.planning === "done") {
    andClauses.push({
      OR: [
        { sprintCompletedId: { not: null } },
        { status: { in: [...LEGACY_DONE_ISSUE_STATUSES] } },
      ],
    });
  } else if (input.planning === "all") {
    // No sprintId constraint
  } else if (statuses.length === 0) {
    // Backwards-compatible default: unplanned master backlog items
    andClauses.push({ sprintId: null });
  }

  if (statuses.length > 0) {
    andClauses.push({ status: { in: statuses } });
  }

  if (severities.length > 0) {
    const wantsUnset = severities.includes(SEVERITY_UNSET);
    const values = severities.filter((s): s is WorkSeverity => s !== SEVERITY_UNSET);
    if (wantsUnset && values.length > 0) {
      andClauses.push({ OR: [{ severity: null }, { severity: { in: values } }] });
    } else if (wantsUnset) {
      andClauses.push({ severity: null });
    } else {
      andClauses.push({ severity: { in: values } });
    }
  }

  if (assigneeIds.length > 0) {
    const wantsUnassigned = assigneeIds.includes(ASSIGNEE_UNASSIGNED);
    const values = assigneeIds.filter((id) => id !== ASSIGNEE_UNASSIGNED);
    if (wantsUnassigned && values.length > 0) {
      andClauses.push({
        OR: [{ assigneeId: null }, { assigneeId: { in: values } }],
      });
    } else if (wantsUnassigned) {
      andClauses.push({ assigneeId: null });
    } else {
      andClauses.push({ assigneeId: { in: values } });
    }
  }

  if (scopes.length > 0) {
    const wantsNone = scopes.includes(SCOPE_NONE_KEY);
    const values = scopes.filter((s): s is AppIssueScope => s !== SCOPE_NONE_KEY);
    if (wantsNone && values.length > 0) {
      andClauses.push({ OR: [{ scope: null }, { scope: { in: values } }] });
    } else if (wantsNone) {
      andClauses.push({ scope: null });
    } else {
      andClauses.push({ scope: { in: values } });
    }
  }

  if (epicIds.length > 0) {
    const wantsNone = epicIds.includes(EPIC_NONE_KEY);
    const values = epicIds.filter((id) => id !== EPIC_NONE_KEY);
    if (wantsNone && values.length > 0) {
      andClauses.push({ OR: [{ epicId: null }, { epicId: { in: values } }] });
    } else if (wantsNone) {
      andClauses.push({ epicId: null });
    } else if (values.length === 1) {
      andClauses.push({ epicId: values[0] });
    } else {
      andClauses.push({ epicId: { in: values } });
    }
  }

  if (releaseIds.length > 0) {
    const wantsNone = releaseIds.includes(RELEASE_NONE_KEY);
    const values = releaseIds.filter((id) => id !== RELEASE_NONE_KEY);
    if (wantsNone && values.length > 0) {
      andClauses.push({
        OR: [{ releaseId: null }, { releaseId: { in: values } }],
      });
    } else if (wantsNone) {
      andClauses.push({ releaseId: null });
    } else if (values.length === 1) {
      andClauses.push({ releaseId: values[0] });
    } else {
      andClauses.push({ releaseId: { in: values } });
    }
  }

  if (trimmedQ) {
    andClauses.push({
      OR: [
        { title: { contains: trimmedQ, mode: "insensitive" as const } },
        { code: { contains: trimmedQ, mode: "insensitive" as const } },
      ],
    });
  }

  const base: Record<string, unknown> = {
    projectId: input.projectId,
    ...(input.kind ? { kind: input.kind } : {}),
  };
  const orClauses = andClauses.filter((c) => "OR" in c);
  const simpleClauses = andClauses.filter((c) => !("OR" in c));
  for (const clause of simpleClauses) {
    Object.assign(base, clause);
  }
  if (orClauses.length === 0) return base;
  if (orClauses.length === 1) return { ...base, ...orClauses[0] };
  return { ...base, AND: orClauses };
}

export function backlogListOrderBy(sort: BacklogSort = "rank") {
  switch (sort) {
    case "updated":
      return [{ updatedAt: "desc" as const }, { rank: "asc" as const }];
    case "created":
      return [{ createdAt: "desc" as const }, { rank: "asc" as const }];
    case "code":
      return [{ code: "asc" as const }];
    case "rank":
    case "severity":
    case "points":
    default:
      return [{ rank: "asc" as const }, { code: "asc" as const }];
  }
}

export function backlogSearchWhere(workspaceId: string, q?: string) {
  const scoped = { project: { workspaceId } };
  const trimmed = q?.trim();
  if (!trimmed) return scoped;
  return {
    AND: [
      scoped,
      {
        OR: [
          { title: { contains: trimmed, mode: "insensitive" as const } },
          { code: { contains: trimmed, mode: "insensitive" as const } },
        ],
      },
    ],
  };
}

export type {
  BacklogGroupBy,
  BacklogLaneBy,
  BacklogPlanningFilter,
  BacklogSort,
  BacklogViewMode,
};

export const BACKLOG_SEARCH_API = "/api/backlog-items";
