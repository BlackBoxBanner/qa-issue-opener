import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { TasksBoardView } from "@/features/tasks/tasks-board-view";
import type { BoardPayload } from "@/features/tasks/task-types";
import { PageLoading } from "@/components/page-loading";
import { ServiceError } from "@/lib/services/errors";
import { redirect } from "next/navigation";
import { canViewProjectSection } from "@/lib/project-access";
import {
  getProjectAccess,
  listUserProjectNavs,
} from "@/lib/services/projects";
import { getProjectBoard } from "@/lib/services/tasks";
import type { AppRole } from "@/lib/types";

type SearchParams = Promise<{
  sprint?: string;
  kind?: string;
  owner?: string;
  q?: string;
  view?: string;
}>;

const BOARD_VIEWS = ["board", "list", "people", "calendar", "gantt"] as const;
type BoardView = (typeof BOARD_VIEWS)[number];

export default function ProjectBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading board" />}>
      <BoardContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BoardContent({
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
  if (!canViewProjectSection(access, "board")) {
    redirect(`/projects/${id}`);
  }
  const sp = await searchParams;
  const kind = sp.kind === "PBI" || sp.kind === "BUG" ? sp.kind : undefined;
  const ownerId = sp.owner?.trim() || undefined;
  const q = sp.q?.trim() || undefined;
  const view: BoardView = BOARD_VIEWS.includes(sp.view as BoardView)
    ? (sp.view as BoardView)
    : "board";

  let result;
  let allProjects;
  try {
    [result, allProjects] = await Promise.all([
      getProjectBoard(id, {
        sprintId: sp.sprint,
        kind,
        ownerId,
        q,
      }),
      listUserProjectNavs({ id: user.id, role: user.role as AppRole }),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <TasksBoardView
      project={result.project}
      projects={allProjects.map((p) => ({
        id: p.id,
        key: p.key,
        name: p.name,
        status: p.status,
      }))}
      sprint={result.sprint as BoardPayload["sprint"]}
      sprints={result.sprints as BoardPayload["sprints"]}
      tasks={result.tasks as BoardPayload["tasks"]}
      unpulled={result.unpulled as BoardPayload["unpulled"]}
      owners={result.owners}
      kindFilter={kind ?? "all"}
      ownerFilter={ownerId ?? ""}
      query={q ?? ""}
      view={view}
      userRole={user.role as AppRole}
      userId={user.id}
    />
  );
}
