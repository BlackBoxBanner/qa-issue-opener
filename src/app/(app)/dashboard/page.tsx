import { Suspense } from "react";
import { auth } from "@/auth";
import { getDashboardStats } from "@/lib/dashboard-stats";
import {
  DashboardClient,
  DashboardLoadingFallback,
} from "@/features/report/dashboard-client";

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoadingFallback />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const session = await auth();
  const user = session!.user;

  const {
    statusCounts,
    total,
    openUnassigned,
    assignedToMe,
    createdByMe,
    overdueAssignedToMe,
    overdueWorkspace,
    recent,
  } = await getDashboardStats(user.id, user.role);

  return (
    <DashboardClient
      statusCounts={statusCounts}
      total={total}
      openUnassigned={openUnassigned}
      assignedToMe={assignedToMe}
      createdByMe={createdByMe}
      overdueAssignedToMe={overdueAssignedToMe}
      overdueWorkspace={overdueWorkspace}
      recent={recent}
      userRole={user.role}
    />
  );
}
