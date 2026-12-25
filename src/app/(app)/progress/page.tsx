import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  ProgressEffortSections,
  ProgressFilters,
} from "@/features/report/progress-report-client";
import { ReportClient, ReportLoadingFallback } from "@/features/report/report-client";
import { homePathForRole } from "@/lib/home-path";
import { canViewProgress } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";
import {
  getWorkspaceProgressStats,
  parseWeekParam,
  weekKey,
} from "@/lib/qa-report-stats";
import {
  getTicketIntakeMetrics,
  loadProgressEffortContext,
} from "@/lib/services/effort-reports";

type SearchParams = Promise<{
  week?: string;
  project?: string;
  sprint?: string;
  release?: string;
}>;

export default function ProgressPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ReportLoadingFallback variant="workspace" />}>
      <ProgressContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ProgressContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await auth();
  const user = session!.user;
  if (!canViewProgress(user.role as AppRole)) {
    redirect(homePathForRole(user.role));
  }

  const sp = await searchParams;
  const weekStart = parseWeekParam(sp.week);
  const [report, effortContext] = await Promise.all([
    getWorkspaceProgressStats(weekStart),
    loadProgressEffortContext({
      projectId: sp.project,
      sprintId: sp.sprint,
      releaseId: sp.release,
    }),
  ]);
  const intakeMetrics = await getTicketIntakeMetrics(effortContext.project.id);

  return (
    <ReportClient
      report={report}
      variant="workspace"
      progressParams={{
        project: effortContext.project.id,
        sprint: effortContext.sprintId,
        release: effortContext.releaseId,
      }}
      afterHeader={
        <>
          <ProgressFilters
            projectId={effortContext.project.id}
            sprintId={effortContext.sprintId}
            releaseId={effortContext.releaseId}
            week={sp.week ? weekKey(weekStart) : null}
            projects={effortContext.projects}
            sprints={effortContext.sprints}
            releases={effortContext.releases}
          />
          <ProgressEffortSections
            effort={effortContext.effort}
            sprintReport={effortContext.sprintReport}
            intakeMetrics={intakeMetrics}
          />
        </>
      }
    />
  );
}
