import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { fetchCurrentWorkspace } from "@/lib/workspace";
import {
  parseWorkLogDateRange,
  type WorkLogPersonTotal,
  type WorkLogReportTotals,
} from "@/lib/work-log-report";
import type { AppRole } from "@/lib/types";

const WORK_LOG_PAGE_SIZE = 50;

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
  page: number;
  pageSize: number;
  totalLogs: number;
  totalPages: number;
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

function bucketForAction(
  action: string,
  actorRole: string,
): "dev" | "qa" | "pm" {
  if (action === "DEV_HANDOFF" || action === "DEV_COMPLETE") return "dev";
  if (
    action === "QA_PASS" ||
    action === "QA_FAIL" ||
    action === "QA_RESEND_TO_DEV"
  ) {
    return "qa";
  }
  if (actorRole === "QA") return "qa";
  if (actorRole === "PM" || actorRole === "ADMIN") return "pm";
  return "dev";
}

const getWorkLogFilterOptions = unstable_cache(
  async () => {
    const workspace = await fetchCurrentWorkspace();
    const [users, projects] = await Promise.all([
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
    return {
      workspaceId: workspace.id,
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role as AppRole,
      })),
      projects,
    };
  },
  ["work-log-filter-options"],
  { revalidate: 60, tags: ["users", "projects"] },
);

export async function getWorkLogReport(
  currentUserId: string,
  filters: {
    from?: string;
    to?: string;
    projectId?: string;
    actorId?: string;
    role?: string;
    page?: number;
  },
): Promise<WorkLogReportResult> {
  const filterOptions = await getWorkLogFilterOptions();
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * WORK_LOG_PAGE_SIZE;

  const dateBounds = parseWorkLogDateRange({
    from: filters.from,
    to: filters.to,
  });
  const roleFilter =
    filters.role && VALID_ROLES.has(filters.role)
      ? (filters.role as AppRole)
      : undefined;

  const dateFilter =
    dateBounds.gte || dateBounds.lte
      ? {
          createdAt: {
            ...(dateBounds.gte ? { gte: dateBounds.gte } : {}),
            ...(dateBounds.lte ? { lte: dateBounds.lte } : {}),
          },
        }
      : {};
  const projectScope = {
    project: { workspaceId: filterOptions.workspaceId },
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
  };

  const where = {
    ...projectScope,
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(roleFilter ? { role: roleFilter } : {}),
    ...dateFilter,
  };

  const myWhere = {
    ...projectScope,
    actorId: currentUserId,
    ...dateFilter,
  };

  const [rows, totalLogs, grouped, myAgg] = await Promise.all([
    prisma.taskWorkLog.findMany({
      where,
      select: {
        id: true,
        role: true,
        action: true,
        effortMinutes: true,
        note: true,
        round: true,
        createdAt: true,
        actor: { select: { id: true, name: true } },
        task: { select: { id: true, code: true } },
        backlogItem: { select: { id: true, code: true, title: true } },
        project: { select: { id: true, key: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: WORK_LOG_PAGE_SIZE,
      skip,
    }),
    prisma.taskWorkLog.count({ where }),
    prisma.taskWorkLog.groupBy({
      by: ["actorId", "role", "action"],
      where,
      _sum: { effortMinutes: true },
      _count: { _all: true },
    }),
    prisma.taskWorkLog.aggregate({
      where: myWhere,
      _sum: { effortMinutes: true },
    }),
  ]);

  const userById = new Map(filterOptions.users.map((u) => [u.id, u.name]));
  const missingActorIds = [
    ...new Set(
      grouped.map((g) => g.actorId).filter((id) => !userById.has(id)),
    ),
  ];
  if (missingActorIds.length > 0) {
    const inactiveUsers = await prisma.user.findMany({
      where: { id: { in: missingActorIds } },
      select: { id: true, name: true },
    });
    for (const u of inactiveUsers) {
      userById.set(u.id, u.name);
    }
  }
  const totals: WorkLogReportTotals = {
    rounds: 0,
    devMinutes: 0,
    qaMinutes: 0,
    pmMinutes: 0,
    totalMinutes: 0,
  };
  const personMap = new Map<string, WorkLogPersonTotal>();

  for (const g of grouped) {
    const minutes = g._sum.effortMinutes ?? 0;
    const count = g._count._all;
    const bucket = bucketForAction(g.action, g.role);
    totals.rounds += count;
    totals.totalMinutes += minutes;
    if (bucket === "dev") totals.devMinutes += minutes;
    else if (bucket === "qa") totals.qaMinutes += minutes;
    else totals.pmMinutes += minutes;

    let entry = personMap.get(g.actorId);
    if (!entry) {
      entry = {
        actorId: g.actorId,
        actorName: userById.get(g.actorId) ?? "Unknown",
        actorRole: g.role,
        rounds: 0,
        devMinutes: 0,
        qaMinutes: 0,
        pmMinutes: 0,
        totalMinutes: 0,
      };
      personMap.set(g.actorId, entry);
    }
    entry.rounds += count;
    entry.totalMinutes += minutes;
    if (bucket === "dev") entry.devMinutes += minutes;
    else if (bucket === "qa") entry.qaMinutes += minutes;
    else entry.pmMinutes += minutes;
  }

  const byPerson = [...personMap.values()].sort(
    (a, b) => b.totalMinutes - a.totalMinutes,
  );
  const myTotalMinutes = myAgg._sum.effortMinutes ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalLogs / WORK_LOG_PAGE_SIZE));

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
    page,
    pageSize: WORK_LOG_PAGE_SIZE,
    totalLogs,
    totalPages,
    users: filterOptions.users,
    projects: filterOptions.projects,
  };
}
