import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getQaReportStats } from "@/lib/qa-report-stats";
import { canViewQaReport } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";
import { ReportClient, ReportLoadingFallback } from "@/features/report/report-client";
import {
  getQaTaskEffort,
  listQaInboxTasks,
} from "@/lib/services/effort-reports";
import { prisma } from "@/lib/db";
import { getCurrentWorkspace } from "@/lib/workspace";

export default function ReportPage() {
  return (
    <Suspense fallback={<ReportLoadingFallback />}>
      <ReportContent />
    </Suspense>
  );
}

async function ReportContent() {
  const session = await auth();
  const user = session!.user;
  if (!canViewQaReport(user.role as AppRole)) {
    redirect("/dashboard");
  }

  const workspace = await getCurrentWorkspace();
  const [report, qaEffort, qaInboxTasks, inboxTaskLinks] = await Promise.all([
    getQaReportStats(user.id),
    getQaTaskEffort(),
    listQaInboxTasks(),
    prisma.task.findMany({
      where: {
        status: "IN_QA",
        sprint: { state: "ACTIVE" },
        project: { workspaceId: workspace.id },
      },
      select: { id: true, backlogItemId: true },
    }),
  ]);

  const taskIdByBacklogItemId = Object.fromEntries(
    inboxTaskLinks.map((row) => [row.backlogItemId, row.id]),
  );

  return (
    <ReportClient
      report={report}
      qaEffort={qaEffort}
      qaInboxTasks={qaInboxTasks}
      taskIdByBacklogItemId={taskIdByBacklogItemId}
    />
  );
}
