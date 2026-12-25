import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { BacklogListClient } from "@/features/backlog/backlog-list-client";
import type { BacklogListItem } from "@/features/backlog/backlog-types";
import { PageLoading } from "@/components/page-loading";
import { ServiceError } from "@/lib/services/errors";
import { listProjectBacklog } from "@/lib/services/backlog";
import { redirect } from "next/navigation";
import { canViewProjectSection } from "@/lib/project-access";
import {
  getProjectAccess,
  listProjectsForUser,
} from "@/lib/services/projects";
import type { AppRole } from "@/lib/types";

type SearchParams = Promise<{
  kind?: string;
  epic?: string;
  status?: string;
  q?: string;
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
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const q = sp.q?.trim() || undefined;

  let result;
  let allProjects;
  try {
    [result, allProjects] = await Promise.all([
      listProjectBacklog(id, {
        kind,
        epicId: sp.epic,
        status: sp.status,
        q,
        page,
      }),
      listProjectsForUser({ id: user.id, role: user.role as AppRole }),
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
      kindFilter={kind ?? "all"}
      epicFilter={sp.epic ?? ""}
      statusFilter={sp.status ?? ""}
      query={q ?? ""}
      total={result.total}
      userRole={user.role as AppRole}
    />
  );
}
