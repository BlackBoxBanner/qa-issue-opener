import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageLoading } from "@/components/page-loading";
import { RequirementsListClient } from "@/features/requirements/requirements-list-client";
import { canEditPbiRequirements } from "@/lib/permissions";
import { canViewProjectSection } from "@/lib/project-access";
import { ServiceError } from "@/lib/services/errors";
import { listFunctionalRequirements } from "@/lib/services/functional-requirements";
import { getProjectAccess } from "@/lib/services/projects";
import { listActiveUsersForTicket } from "@/lib/services/ticket-users";
import type { AppRole } from "@/lib/types";

export default function ProjectRequirementsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading functional requirements" />}>
      <RequirementsContent params={params} />
    </Suspense>
  );
}

async function RequirementsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;
  const access = await getProjectAccess(
    { id: user.id, role: user.role as AppRole },
    id,
  ).catch((error) => {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 403)
    ) {
      notFound();
    }
    throw error;
  });

  if (!canViewProjectSection(access, "backlog")) {
    redirect(`/projects/${id}`);
  }

  let data;
  let users;
  try {
    [data, users] = await Promise.all([
      listFunctionalRequirements(id),
      listActiveUsersForTicket(),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const canManage =
    canEditPbiRequirements(user.role as AppRole) ||
    canEditPbiRequirements(access.effectiveRole);

  return (
    <RequirementsListClient
      project={data.project}
      requirements={data.requirements}
      pbis={data.pbis}
      users={users}
      currentUserId={user.id}
      canManage={canManage}
    />
  );
}
