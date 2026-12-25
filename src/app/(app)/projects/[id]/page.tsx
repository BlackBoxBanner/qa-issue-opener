import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { DetailLoading } from "@/components/page-loading";
import { ProjectHubClient } from "@/features/projects/project-hub-client";
import { canManageProjects } from "@/lib/permissions";
import { canViewProjectSection } from "@/lib/project-access";
import { ServiceError } from "@/lib/services/errors";
import {
  getProjectAccess,
  getProjectSummary,
  listProjectMembers,
  listWorkspaceUsersForProjects,
} from "@/lib/services/projects";
import type { AppRole } from "@/lib/types";

export default function ProjectHubPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <ProjectHubContent params={params} />
    </Suspense>
  );
}

async function ProjectHubContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const user = session!.user;
  const role = user.role as AppRole;
  const { id } = await params;

  let project;
  let access;
  try {
    [project, access] = await Promise.all([
      getProjectSummary(id),
      getProjectAccess({ id: user.id, role }, id),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && (error.status === 404 || error.status === 403)) {
      notFound();
    }
    throw error;
  }

  const canManage = canManageProjects(role);
  const [members, availableUsers] = await Promise.all([
    listProjectMembers(project.id),
    canManage ? listWorkspaceUsersForProjects() : Promise.resolve([]),
  ]);

  return (
    <ProjectHubClient
      project={project}
      access={access}
      members={members}
      availableUsers={availableUsers}
      canManage={canManage}
      showProgress={canViewProjectSection(access, "progress")}
    />
  );
}
