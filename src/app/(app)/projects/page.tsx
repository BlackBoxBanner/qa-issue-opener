import { Suspense } from "react";
import { auth } from "@/auth";
import { PageLoading } from "@/components/page-loading";
import { ProjectsListClient } from "@/features/projects/projects-list-client";
import { canManageProjects } from "@/lib/permissions";
import { listProjectsWithCounts } from "@/lib/services/projects";
import type { AppRole } from "@/lib/types";

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading projects" />}>
      <ProjectsContent />
    </Suspense>
  );
}

async function ProjectsContent() {
  const session = await auth();
  const user = session!.user;
  const role = user.role as AppRole;
  const projects = await listProjectsWithCounts({ id: user.id, role });

  return (
    <ProjectsListClient
      projects={projects}
      canManage={canManageProjects(role)}
    />
  );
}
