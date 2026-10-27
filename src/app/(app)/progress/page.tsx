import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getWorkspaceProgressStats } from "@/lib/qa-report-stats";
import { homePathForRole } from "@/lib/home-path";
import { ReportClient, ReportLoadingFallback } from "../report/report-client";

export default function ProgressPage() {
  return (
    <Suspense fallback={<ReportLoadingFallback variant="workspace" />}>
      <ProgressContent />
    </Suspense>
  );
}

async function ProgressContent() {
  const session = await auth();
  const user = session!.user;
  if (user.role !== "PM" && user.role !== "ADMIN") {
    redirect(homePathForRole(user.role));
  }

  const report = await getWorkspaceProgressStats();

  return <ReportClient report={report} variant="workspace" />;
}
