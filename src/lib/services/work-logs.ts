import { prisma } from "@/lib/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import {
  aggregateWorkLogsByPerson,
  parseWorkLogDateRange,
  type WorkLogPersonTotal,
  type WorkLogReportTotals,
} from "@/lib/work-log-report";
import type { AppRole } from "@/lib/types";

export type WorkLogDetailRow = {
  id: string;
  taskId: string;
  taskCode: string;
  backlogItemId: string;
  backlogCode: string;
  backlogTitle: string;
  projectId: string;
  projectKey: string;
  projectName: string;
  actorId: string;
  actorName: string;
  role: AppRole;
  action: string;
  effortMinutes: number;
  note: string;
  round: number;
  createdAt: string;
};

export type WorkLogReportResult = {
  totals: WorkLogReportTotals;
  byPerson: WorkLogPersonTotal[];
  myTotalMinutes: number;
  logs: WorkLogDetailRow[];
  users: Array<{ id: string; name: string; role: AppRole }>;
  projects: Array<{ id: string; key: string; name: string }>;
};

const VALID_ROLES = new Set<string>([
  "QA",
  "DEVELOPER",
  "PM",
  "MANAGEMENT",
  "ADMIN",
  "MEMBER",
]);

export async function getWorkLogReport(
  currentUserId: string,
  filters: {
    from?: string;
    to?: string;
    projectId?: string;
    actorId?: string;
    role?: string;
  },
): Promise<WorkLogReportResult> {
  const workspace = await getCurrentWorkspace();
  const dateBounds = parseWorkLogDateRange({
    from: filters.from,
    to: filters.to,
  });
  const roleFilter =
    filters.role && VALID_ROLES.has(filters.role)
      ? (filters.role as AppRole)
      : undefined;

  const where = {
    project: { workspaceId: workspace.id },
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(roleFilter ? { role: roleFilter } : {}),
    ...(dateBounds.gte || dateBounds.lte
      ? {
          createdAt: {
            ...(dateBounds.gte ? { gte: dateBounds.gte } : {}),
            ...(dateBounds.lte ? { lte: dateBounds.lte } : {}),
          },
        }
      : {}),
  };

  const myWhere = {
    project: { workspaceId: workspace.id },
    actorId: currentUserId,
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
    ...(dateBounds.gte || dateBounds.lte
      ? {
          createdAt: {
            ...(dateBounds.gte ? { gte: dateBounds.gte } : {}),
            ...(dateBounds.lte ? { lte: dateBounds.lte } : {}),
          },
        }
      : {}),
  };

  const [rows, myAgg, users, projects] = await Promise.all([
    prisma.taskWorkLog.findMany({
      where,
      include: {
        actor: { select: { id: true, name: true, role: true } },
        task: { select: { id: true, code: true } },
        backlogItem: { select: { id: true, code: true, title: true } },
        project: { select: { id: true, key: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    prisma.taskWorkLog.aggregate({
      where: myWhere,
      _sum: { effortMinutes: true },
    }),
    prisma.user.findMany({
      where: { active: true },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.project.findMany({
      where: { workspaceId: workspace.id },
      select: { id: true, key: true, name: true },
      orderBy: [{ status: "asc" }, { name: "asc" }],
    }),
  ]);

  const { totals, byPerson } = aggregateWorkLogsByPerson(
    rows.map((r) => ({
      actorId: r.actor.id,
      actorName: r.actor.name,
      actorRole: r.role,
      action: r.action,
      effortMinutes: r.effortMinutes,
    })),
  );

  const myTotalMinutes = myAgg._sum.effortMinutes ?? 0;

  return {
    totals,
    byPerson,
    myTotalMinutes,
    logs: rows.map((r) => ({
      id: r.id,
      taskId: r.task.id,
      taskCode: r.task.code,
      backlogItemId: r.backlogItem.id,
      backlogCode: r.backlogItem.code,
      backlogTitle: r.backlogItem.title,
      projectId: r.project.id,
      projectKey: r.project.key,
      projectName: r.project.name,
      actorId: r.actor.id,
      actorName: r.actor.name,
      role: r.role as AppRole,
      action: r.action,
      effortMinutes: r.effortMinutes,
      note: r.note,
      round: r.round,
      createdAt: r.createdAt.toISOString(),
    })),
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role as AppRole,
    })),
    projects,
  };
}
