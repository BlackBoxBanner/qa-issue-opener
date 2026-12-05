import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  getWorkspaceProgressStats,
  parseWeekParam,
} from "@/lib/qa-report-stats";
import { homePathForRole } from "@/lib/home-path";
import { ReportClient, ReportLoadingFallback } from "@/features/report/report-client";

type SearchParams = Promise<{
  week?: string;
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
  if (user.role !== "PM" && user.role !== "ADMIN") {
    redirect(homePathForRole(user.role));
  }

  const sp = await searchParams;
  const weekStart = parseWeekParam(sp.week);
  const report = await getWorkspaceProgressStats(weekStart);

  return <ReportClient report={report} variant="workspace" />;
}
