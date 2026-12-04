import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { ISSUE_STATUS_VALUES } from "@/lib/types";

export type DashboardStats = {
  statusCounts: Record<string, number>;
  total: number;
  openUnassigned: number;
  assignedToMe: number;
  createdByMe: number;
  recent: Array<{
    id: string;
    code: string;
    title: string;
    status: string;
    updatedAt: string;
    createdBy: { name: string };
    assignee: { name: string } | null;
  }>;
};

async function fetchDashboardStats(
  userId: string,
  role: string,
): Promise<DashboardStats> {
  const [byStatus, total, assignedToMe, createdByMe, openUnassigned, recent] =
    await Promise.all([
      prisma.issue.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.issue.count(),
      role === "DEVELOPER" || role === "ADMIN"
        ? prisma.issue.count({ where: { assigneeId: userId } })
        : Promise.resolve(0),
      role === "QA" || role === "ADMIN"
        ? prisma.issue.count({ where: { createdById: userId } })
        : Promise.resolve(0),
      prisma.issue.count({
        where: { assigneeId: null, status: { in: ["OPEN", "REOPENED"] } },
      }),
      prisma.issue.findMany({
        take: 8,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          code: true,
          title: true,
          status: true,
          updatedAt: true,
          createdBy: { select: { name: true } },
          assignee: { select: { name: true } },
        },
      }),
    ]);

  const statusCounts: Record<string, number> = Object.fromEntries(
    ISSUE_STATUS_VALUES.map((status) => [status, 0]),
  );
  for (const row of byStatus) {
    statusCounts[row.status] = row._count._all;
  }

  return {
    statusCounts,
    total,
    openUnassigned,
    assignedToMe,
    createdByMe,
    recent: recent.map((issue) => ({
      ...issue,
      updatedAt: issue.updatedAt.toISOString(),
    })),
  };
}

/** User-scoped short cache — bust via `revalidateTag("dashboard-stats")`. */
export function getDashboardStats(userId: string, role: string) {
  return unstable_cache(
    () => fetchDashboardStats(userId, role),
    ["dashboard-stats", userId, role],
    { revalidate: 30, tags: ["dashboard-stats"] },
  )();
}
