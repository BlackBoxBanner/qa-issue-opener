import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageLoading } from "@/components/page-loading";
import { NewIssueForm } from "@/features/issues/new-issue-form";
import { getIssueCreateSettings } from "@/lib/app-settings";
import { canCreateBacklogItem } from "@/lib/permissions";
import { listProjects } from "@/lib/services/projects";
import {
  DEFAULT_PROJECT_ID,
  DEFAULT_PROJECT_KEY,
  getDefaultProject,
} from "@/lib/workspace";
import type { AppRole } from "@/lib/types";

export default function NewIssuePage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading new issue form" rows={3} />}>
      <NewIssueContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewIssueContent({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const [session, sp, projects, settings] = await Promise.all([
    auth(),
    searchParams,
    listProjects(),
    getIssueCreateSettings(),
  ]);
  const role = session?.user?.role as AppRole | undefined;
  if (!role || !canCreateBacklogItem(role, "BUG")) {
    redirect("/tickets/new");
  }

  const requestedProject = sp.project
    ? projects.find((p) => p.id === sp.project && p.status === "ACTIVE")
    : undefined;
  const fallbackProject =
    projects.find((p) => p.id === DEFAULT_PROJECT_ID) ??
    projects.find((p) => p.key === DEFAULT_PROJECT_KEY) ??
    projects[0];
  const project =
    requestedProject ?? fallbackProject ?? (await getDefaultProject());

  return (
    <NewIssueForm
      projectId={project.id}
      requireMedia={settings.requireMedia}
      mediaHint={settings.mediaHint}
    />
  );
}