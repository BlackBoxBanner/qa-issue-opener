import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { ReleaseListClient } from "@/features/releases/release-list-client";
import type { ReleaseListItem } from "@/features/releases/release-types";
import { PageLoading } from "@/components/page-loading";
import { isReleaseStatus } from "@/lib/release-rules";
import { ServiceError } from "@/lib/services/errors";
import { redirect } from "next/navigation";
import { canViewProjectSection } from "@/lib/project-access";
import {
  getProjectAccess,
  listProjectsForUser,
} from "@/lib/services/projects";
import { listProjectReleases } from "@/lib/services/releases";
import type { AppRole } from "@/lib/types";

type SearchParams = Promise<{ status?: string }>;

export default function ProjectReleasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading releases" />}>
      <ReleasesContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ReleasesContent({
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
  if (!canViewProjectSection(access, "releases")) {
    redirect(`/projects/${id}`);
  }
  const sp = await searchParams;
  const status = sp.status && isReleaseStatus(sp.status) ? sp.status : undefined;

  let result;
  let allProjects;
  try {
    [result, allProjects] = await Promise.all([
      listProjectReleases(id, { status }),
      listProjectsForUser({ id: user.id, role: user.role as AppRole }),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <ReleaseListClient
      project={result.project}
      projects={allProjects.map((p) => ({
        id: p.id,
        key: p.key,
        name: p.name,
        status: p.status,
      }))}
      releases={result.releases as ReleaseListItem[]}
      defaults={result.defaults}
      statusFilter={status ?? "all"}
      userRole={user.role as AppRole}
    />
  );
}
