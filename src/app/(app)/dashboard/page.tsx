import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDashboardStats } from "@/lib/dashboard-stats";
import { canViewDashboard } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";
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
  if (!canViewDashboard(user.role as AppRole)) {
    redirect("/report");
  }

  const {
    statusCounts,
    total,
    openUnassigned,
    assignedToMe,
    createdByMe,
    overdueAssignedToMe,
    overdueWorkspace,
    recent,
    activeSprintTasks,
    unpulledSprintItems,
    developerMyWorkTasks,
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
      activeSprintTasks={activeSprintTasks}
      unpulledSprintItems={unpulledSprintItems}
      developerMyWorkTasks={developerMyWorkTasks}
      userRole={user.role}
    />
  );
}
