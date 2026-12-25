import { parseStatusFilterParam } from "@/lib/issue-list-filters";
import type { AppIssueStatus } from "@/lib/types";

export type BacklogKindFilter = "PBI" | "BUG";

export function backlogStatusHref(status: string): string {
  return `/backlog?status=${encodeURIComponent(status)}`;
}

export function backlogListPath(
  projectId: string,
  filters: {
    kind?: string;
    status?: string;
    epic?: string;
    q?: string;
  } = {},
): string {
  const query = backlogListSearchString(filters);
  return `/projects/${projectId}/backlog${query}`;
}

/** Query string for `/backlog` and `/issues` redirects. */
export function backlogListSearchString(sp: {
  status?: string | string[];
  kind?: string | string[];
  epic?: string | string[];
  q?: string | string[];
}): string {
  const q = new URLSearchParams();
  const statuses = parseStatusFilterParam(sp.status);
  if (statuses.length > 0) q.set("status", statuses.join(","));
  const kind = Array.isArray(sp.kind) ? sp.kind[0] : sp.kind;
  if (kind === "PBI" || kind === "BUG") q.set("kind", kind);
  const epic = Array.isArray(sp.epic) ? sp.epic[0] : sp.epic;
  if (epic?.trim()) q.set("epic", epic.trim());
  const search = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  if (search?.trim()) q.set("q", search.trim());
  const query = q.toString();
  return query ? `?${query}` : "";
}

/**
 * Master backlog (unplanned) unless a status filter is set — then include
 * in-sprint items so dashboard status tiles have a matching view.
 */
export function backlogListWhere(input: {
  projectId: string;
  kind?: BacklogKindFilter;
  epicId?: string;
  statuses?: AppIssueStatus[];
  q?: string;
}) {
  const statuses = input.statuses ?? [];
  const trimmedQ = input.q?.trim();
  return {
    projectId: input.projectId,
    ...(input.kind ? { kind: input.kind } : {}),
    ...(input.epicId ? { epicId: input.epicId } : {}),
    ...(statuses.length > 0
      ? { status: { in: statuses } }
      : { sprintId: null as null }),
    ...(trimmedQ
      ? {
          OR: [
            { title: { contains: trimmedQ, mode: "insensitive" as const } },
            { code: { contains: trimmedQ, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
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

export const BACKLOG_SEARCH_API = "/api/backlog-items";
