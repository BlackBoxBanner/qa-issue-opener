import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { SprintDetailClient } from "@/features/sprints/sprint-detail-client";
import { SprintReportPanel } from "@/features/sprints/sprint-report-panel";
import type {
  SprintBacklogItem,
  SprintDetail,
  SprintPlannedRef,
} from "@/features/sprints/sprint-types";
import { DetailLoading } from "@/components/page-loading";
import { ServiceError } from "@/lib/services/errors";
import { getSprintReportStats } from "@/lib/services/effort-reports";
import { getSprint } from "@/lib/services/sprints";
import type { AppRole } from "@/lib/types";

export default function SprintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <SprintContent params={params} />
    </Suspense>
  );
}

async function SprintContent({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  let result;
  let sprintReport;
  try {
    [result, sprintReport] = await Promise.all([
      getSprint(id),
      getSprintReportStats(id),
    ]);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="space-y-5">
      <SprintDetailClient
        sprint={result.sprint as SprintDetail}
        items={result.items as SprintBacklogItem[]}
        candidates={result.candidates as SprintBacklogItem[]}
        plannedSprints={result.plannedSprints as SprintPlannedRef[]}
        userRole={user.role as AppRole}
      />
      <SprintReportPanel report={sprintReport} />
    </div>
  );
}
