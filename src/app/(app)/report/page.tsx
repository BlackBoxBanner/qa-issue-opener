import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getQaReportStats } from "@/lib/qa-report-stats";
import { ReportClient, ReportLoadingFallback } from "@/features/report/report-client";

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
  if (user.role !== "QA") {
    redirect("/dashboard");
  }

  const report = await getQaReportStats(user.id);

  return <ReportClient report={report} />;
}
