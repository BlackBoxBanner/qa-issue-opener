import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { SprintListClient } from "@/features/sprints/sprint-list-client";
import type { SprintListItem } from "@/features/sprints/sprint-types";
import { PageLoading } from "@/components/page-loading";
import { ServiceError } from "@/lib/services/errors";
import { redirect } from "next/navigation";
import { canViewProjectSection } from "@/lib/project-access";
import {
  getProjectAccess,
  listProjectsForUser,
} from "@/lib/services/projects";
import { listProjectSprints } from "@/lib/services/sprints";
import { isSprintState } from "@/lib/sprint-rules";
import type { AppRole } from "@/lib/types";

type SearchParams = Promise<{ state?: string }>;

export default function ProjectSprintsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading sprints" />}>
      <SprintsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SprintsContent({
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
  if (!canViewProjectSection(access, "sprints")) {
    redirect(`/projects/${id}`);
  }
  const sp = await searchParams;
  const state = sp.state && isSprintState(sp.state) ? sp.state : undefined;

  let result;
  let allProjects;
  try {
    [result, allProjects] = await Promise.all([
      listProjectSprints(id, { state }),
      listProjectsForUser({ id: user.id, role: user.role as AppRole }),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <SprintListClient
      project={result.project}
      projects={allProjects.map((p) => ({
        id: p.id,
        key: p.key,
        name: p.name,
        status: p.status,
      }))}
      sprints={result.sprints as SprintListItem[]}
      cadence={result.cadence}
      defaults={result.defaults}
      stateFilter={state ?? "all"}
      userRole={user.role as AppRole}
    />
  );
}
