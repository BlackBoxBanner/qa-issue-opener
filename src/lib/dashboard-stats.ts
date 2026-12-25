import { unstable_cache } from "next/cache";
import { sprintScopedTaskStatuses } from "@/lib/backlog-progress";
import { bangkokTodayDate } from "@/lib/bangkok-calendar";
import { prisma } from "@/lib/db";
import {
  backlogWorkspaceWhere,
  fillStatusCounts,
  openUnassignedBacklogWhere,
  overdueBacklogWhere,
} from "@/lib/dashboard-aggregates";
import {
  listActiveSprintTasksForUser,
  listDeveloperMyWorkTasks,
  listUnpulledActiveSprintItems,
  type ActiveSprintTaskRow,
  type DeveloperMyWorkTaskRow,
  type UnpulledSprintItemRow,
} from "@/lib/services/effort-reports";
import { fetchCurrentWorkspace } from "@/lib/workspace";

export type DashboardStats = {
  statusCounts: Record<string, number>;
  total: number;
  openUnassigned: number;
  assignedToMe: number;
  createdByMe: number;
  overdueAssignedToMe: number;
  overdueWorkspace: number;
  recent: Array<{
    id: string;
    code: string;
    title: string;
    status: string;
    sprintId: string | null;
    sprintCompletedId: string | null;
    taskStatuses: string[];
    sprintName: string | null;
    updatedAt: string;
    createdBy: { name: string };
    assignee: { name: string } | null;
  }>;
  activeSprintTasks: ActiveSprintTaskRow[];
  unpulledSprintItems: UnpulledSprintItemRow[];
  developerMyWorkTasks: DeveloperMyWorkTaskRow[];
};

async function fetchDashboardStats(
  userId: string,
  role: string,
): Promise<DashboardStats> {
  const today = bangkokTodayDate();
  const workspace = await fetchCurrentWorkspace();
  const scoped = backlogWorkspaceWhere(workspace.id);
  const overdueBase = overdueBacklogWhere(workspace.id, today);

  const [
    byStatus,
    assignedToMe,
    createdByMe,
    openUnassigned,
    overdueAssignedToMe,
    overdueWorkspace,
    recent,
    activeSprintTasks,
    unpulledSprintItems,
    developerMyWorkTasks,
  ] = await Promise.all([
    prisma.backlogItem.groupBy({
      by: ["status"],
      where: scoped,
      _count: { _all: true },
    }),
    role === "DEVELOPER" || role === "ADMIN"
      ? prisma.backlogItem.count({ where: { assigneeId: userId, ...scoped } })
      : Promise.resolve(0),
    role === "QA" || role === "ADMIN"
      ? prisma.backlogItem.count({ where: { createdById: userId, ...scoped } })
      : Promise.resolve(0),
    prisma.backlogItem.count({
      where: openUnassignedBacklogWhere(workspace.id),
    }),
    role === "DEVELOPER" || role === "ADMIN"
      ? prisma.backlogItem.count({
          where: { assigneeId: userId, ...overdueBase },
        })
      : Promise.resolve(0),
    role === "PM" || role === "ADMIN"
      ? prisma.backlogItem.count({ where: overdueBase })
      : Promise.resolve(0),
    prisma.backlogItem.findMany({
      where: scoped,
      take: 8,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        sprintId: true,
        sprintCompletedId: true,
        updatedAt: true,
        createdBy: { select: { name: true } },
        assignee: { select: { name: true } },
        sprint: { select: { name: true } },
        tasks: { select: { sprintId: true, status: true } },
      },
    }),
    role === "DEVELOPER" || role === "ADMIN"
      ? listActiveSprintTasksForUser(userId)
      : Promise.resolve([]),
    role === "DEVELOPER" || role === "ADMIN"
      ? listUnpulledActiveSprintItems()
      : Promise.resolve([]),
    role === "DEVELOPER" || role === "ADMIN"
      ? listDeveloperMyWorkTasks(userId)
      : Promise.resolve([]),
  ]);

  const total = byStatus.reduce((sum, row) => sum + row._count._all, 0);

  return {
    statusCounts: fillStatusCounts(byStatus),
    total,
    openUnassigned,
    assignedToMe,
    createdByMe,
    overdueAssignedToMe,
    overdueWorkspace,
    recent: recent.map((item) => ({
      id: item.id,
      code: item.code,
      title: item.title,
      status: item.status,
      sprintId: item.sprintId,
      sprintCompletedId: item.sprintCompletedId,
      taskStatuses: sprintScopedTaskStatuses(
        item.sprintId,
        item.sprintCompletedId,
        item.tasks,
      ),
      sprintName: item.sprint?.name ?? null,
      updatedAt: item.updatedAt.toISOString(),
      createdBy: item.createdBy,
      assignee: item.assignee,
    })),
    activeSprintTasks,
    unpulledSprintItems,
    developerMyWorkTasks,
  };
}

/** User-scoped short cache — bust via `revalidateTag("dashboard-stats")`. */
export function getDashboardStats(userId: string, role: string) {
  return unstable_cache(
    () => fetchDashboardStats(userId, role),
    ["dashboard-stats-v2", userId, role],
    { revalidate: 30, tags: ["dashboard-stats"] },
  )();
}
