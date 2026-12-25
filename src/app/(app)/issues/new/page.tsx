import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { NewIssueForm } from "@/features/issues/new-issue-form";
import { getIssueCreateSettings } from "@/lib/app-settings";
import { canCreateBacklogItem } from "@/lib/permissions";
import { listProjects } from "@/lib/services/projects";
import { getDefaultProject } from "@/lib/workspace";
import type { AppRole } from "@/lib/types";

export default async function NewIssuePage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const session = await auth();
  const role = session?.user?.role as AppRole | undefined;
  if (!role || !canCreateBacklogItem(role, "BUG")) {
    redirect("/tickets/new");
  }

  const sp = await searchParams;
  const [projects, defaultProject, settings] = await Promise.all([
    listProjects(),
    getDefaultProject(),
    getIssueCreateSettings(),
  ]);

  const requestedProject = sp.project
    ? projects.find((p) => p.id === sp.project && p.status === "ACTIVE")
    : undefined;
  const project = requestedProject ?? defaultProject;

  return (
    <NewIssueForm
      projectId={project.id}
      requireMedia={settings.requireMedia}
      mediaHint={settings.mediaHint}
    />
  );
}