import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { BacklogListClient } from "@/features/backlog/backlog-list-client";
import type { BacklogListItem } from "@/features/backlog/backlog-types";
import { PageLoading } from "@/components/page-loading";
import {
  parseBacklogGroupBy,
  parseBacklogLaneBy,
  parseBacklogPlanningFilter,
  parseBacklogSort,
  parseBacklogView,
} from "@/lib/backlog-views";
import { canViewProjectSection } from "@/lib/project-access";
import { listProjectBacklog } from "@/lib/services/backlog";
import { ServiceError } from "@/lib/services/errors";
import {
  getProjectAccess,
  listUserProjectNavs,
} from "@/lib/services/projects";
import type { AppRole } from "@/lib/types";

type SearchParams = Promise<{
  kind?: string;
  planning?: string;
  epic?: string;
  release?: string;
  status?: string;
  severity?: string;
  assignee?: string;
  scope?: string;
  q?: string;
  sort?: string;
  groupBy?: string;
  view?: string;
  laneBy?: string;
  page?: string;
}>;

export default function ProjectBacklogPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading backlog" />}>
      <BacklogContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BacklogContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;
  const access = await getProjectAccess(
    { id: user.id, role: user.role as AppRole },
    id,
  ).catch((error) => {
    if (error instanceof ServiceError && (error.status === 404 || error.status === 403)) {
      notFound();
    }
    throw error;
  });
  if (!canViewProjectSection(access, "backlog")) {
    redirect(`/projects/${id}`);
  }
  const sp = await searchParams;
  const kind = sp.kind === "PBI" || sp.kind === "BUG" ? sp.kind : undefined;
  const view = parseBacklogView(sp.view);
  const groupBy = parseBacklogGroupBy(sp.groupBy);
  const sort = parseBacklogSort(sp.sort);
  const laneBy = parseBacklogLaneBy(sp.laneBy);
  const explicitPlanning = parseBacklogPlanningFilter(sp.planning);
  const effectivePlanning =
    explicitPlanning ?? (view === "lanes" ? "all" : undefined);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const q = sp.q?.trim() || undefined;

  let result;
  let allProjects;
  try {
    [result, allProjects] = await Promise.all([
      listProjectBacklog(id, {
        kind,
        planning: effectivePlanning,
        epicId: sp.epic,
        release: sp.release,
        status: sp.status,
        severity: sp.severity,
        assignee: sp.assignee,
        scope: sp.scope,
        q,
        sort,
        page,
      }),
      listUserProjectNavs({ id: user.id, role: user.role as AppRole }),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const projects = allProjects.map((p) => ({
    id: p.id,
    key: p.key,
    name: p.name,
    status: p.status,
  }));

  return (
    <BacklogListClient
      project={result.project}
      projects={projects}
      items={result.items as unknown as BacklogListItem[]}
      epics={result.epics}
      releases={result.releases}
      sprints={result.sprints}
      assignees={result.assignees}
      kindFilter={kind ?? "all"}
      planningFilter={explicitPlanning ?? ""}
      epicFilter={sp.epic ?? ""}
      releaseFilter={sp.release ?? ""}
      statusFilter={sp.status ?? ""}
      severityFilter={sp.severity ?? ""}
      assigneeFilter={sp.assignee ?? ""}
      scopeFilter={sp.scope ?? ""}
      query={q ?? ""}
      sort={sort}
      groupBy={groupBy}
      view={view}
      laneBy={laneBy}
      total={result.total}
      userRole={user.role as AppRole}
    />
  );
}
