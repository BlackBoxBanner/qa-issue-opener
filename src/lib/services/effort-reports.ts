import { formatCalendarDateString } from "@/lib/bangkok-calendar";
import { prisma } from "@/lib/db";
import {
  aggregateEffort,
  effortEventsFromRows,
  qaEffortFromEvents,
  type EffortAggregate,
  type EffortBacklogRow,
  type EffortFilter,
  type EffortTaskRow,
  type EffortTicketRow,
  type QaEffortAggregate,
} from "@/lib/effort-aggregates";
import { ACTIVE_TASK_STATUSES } from "@/lib/pull-task";
import {
  DEVELOPER_MY_WORK_STATUSES,
  isUnpulledSprintItem,
  QA_INBOX_STATUS,
} from "@/lib/task-work-queues";
import { ServiceError } from "@/lib/services/errors";
import { getProject, listProjects } from "@/lib/services/projects";
import {
  buildSprintReport,
  type SprintReportStats,
} from "@/lib/sprint-report-stats";
import {
  computeTicketIntakeMetrics,
  type TicketIntakeMetrics,
} from "@/lib/ticket-intake-metrics";
import type { AppRole } from "@/lib/types";
import { getCurrentWorkspace, getDefaultProject } from "@/lib/workspace";

export type ReportFilterOption = {
  id: string;
  name: string;
  state?: string;
};

export type SprintReportView = SprintReportStats & {
  name: string;
  startDate: string | null;
  endDate: string | null;
};

export type QaTaskEffortView = QaEffortAggregate & {
  tasks: Array<{
    taskId: string;
    code: string;
    title: string;
    minutes: number;
    hours: number;
  }>;
};

export type ActiveSprintTaskRow = {
  id: string;
  code: string;
  title: string;
  status: string;
  updatedAt: string;
  backlogItem: { code: string; title: string };
  sprint: { id: string; name: string };
};

export type QaInboxTaskRow = ActiveSprintTaskRow & {
  owner: { name: string } | null;
  projectId: string;
};

export type DeveloperMyWorkTaskRow = ActiveSprintTaskRow & {
  projectId: string;
};

export type UnpulledSprintItemRow = {
  id: string;
  projectId: string;
  kind: string;
  code: string;
  title: string;
  severity: string | null;
  sprint: { id: string; name: string };
};

function asRole(value: string | null | undefined): AppRole | null {
  if (
    value === "QA" ||
    value === "PM" ||
    value === "DEVELOPER" ||
    value === "ADMIN" ||
    value === "MANAGEMENT"
  ) {
    return value;
  }
  return null;
}

async function loadEffortRows(projectId?: string): Promise<{
  tickets: EffortTicketRow[];
  tasks: EffortTaskRow[];
  backlogItems: EffortBacklogRow[];
}> {
  const workspace = await getCurrentWorkspace();
  const projectScope = {
    project: {
      workspaceId: workspace.id,
      ...(projectId ? { id: projectId } : {}),
    },
  };

  const [ticketRows, taskRows, backlogRows] = await Promise.all([
    prisma.ticket.findMany({
      where: {
        ...projectScope,
        acknowledgementEffort: { not: null },
      },
      select: {
        id: true,
        projectId: true,
        acknowledgementEffort: true,
        acknowledgedAt: true,
        acknowledgedBy: { select: { role: true } },
        backlogItem: {
          select: {
            sprintId: true,
            sprintCompletedId: true,
            releaseId: true,
          },
        },
      },
    }),
    prisma.task.findMany({
      where: {
        ...projectScope,
        OR: [{ developerEffort: { not: null } }, { qaEffort: { not: null } }],
      },
      select: {
        id: true,
        projectId: true,
        sprintId: true,
        releaseId: true,
        developerEffort: true,
        qaEffort: true,
        completedAt: true,
        updatedAt: true,
        owner: { select: { role: true } },
      },
    }),
    prisma.backlogItem.findMany({
      where: {
        ...projectScope,
        kind: "BUG",
        reportingEffort: { not: null },
      },
      select: {
        id: true,
        projectId: true,
        reportingEffort: true,
        createdAt: true,
        sprintId: true,
        sprintCompletedId: true,
        releaseId: true,
        createdBy: { select: { role: true } },
      },
    }),
  ]);

  const tickets: EffortTicketRow[] = ticketRows.map((row) => ({
    id: row.id,
    projectId: row.projectId,
    acknowledgementEffort: row.acknowledgementEffort,
    acknowledgedAt: row.acknowledgedAt,
    acknowledgedByRole: asRole(row.acknowledgedBy?.role),
    sprintId: row.backlogItem?.sprintId ?? null,
    sprintCompletedId: row.backlogItem?.sprintCompletedId ?? null,
    releaseId: row.backlogItem?.releaseId ?? null,
  }));

  const tasks: EffortTaskRow[] = taskRows.map((row) => ({
    id: row.id,
    projectId: row.projectId,
    sprintId: row.sprintId,
    releaseId: row.releaseId,
    ownerRole: asRole(row.owner?.role),
    developerEffort: row.developerEffort,
    qaEffort: row.qaEffort,
    completedAt: row.completedAt,
    updatedAt: row.updatedAt,
  }));

  const backlogItems = backlogRows.map((row) => ({
    id: row.id,
    projectId: row.projectId,
    reportingEffort: row.reportingEffort,
    createdAt: row.createdAt,
    createdByRole: asRole(row.createdBy.role),
    sprintId: row.sprintId,
    sprintCompletedId: row.sprintCompletedId,
    releaseId: row.releaseId,
  }));

  return { tickets, tasks, backlogItems };
}

export async function getEffortAggregate(
  filter: EffortFilter,
): Promise<EffortAggregate> {
  const rows = await loadEffortRows(filter.projectId);
  return aggregateEffort(
    effortEventsFromRows({
      tickets: rows.tickets,
      tasks: rows.tasks,
      backlogItems: rows.backlogItems,
    }),
    filter,
  );
}

export async function getSprintReportStats(
  sprintId: string,
): Promise<SprintReportView> {
  const workspace = await getCurrentWorkspace();
  const sprint = await prisma.sprint.findFirst({
    where: { id: sprintId, project: { workspaceId: workspace.id } },
  });
  if (!sprint) {
    throw new ServiceError("Sprint not found", 404);
  }

  const items = await prisma.backlogItem.findMany({
    where: {
      OR: [{ sprintId: sprint.id }, { sprintCompletedId: sprint.id }],
    },
    select: {
      id: true,
      kind: true,
      storyPoints: true,
      status: true,
      sprintId: true,
      sprintCompletedId: true,
      tasks: {
        where: { sprintId: sprint.id },
        select: { status: true, completedAt: true },
        orderBy: { completedAt: "asc" },
      },
    },
  });

  const stats = buildSprintReport({
    sprint: {
      id: sprint.id,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
    },
    items: items.map((item) => ({
      id: item.id,
      kind: item.kind,
      storyPoints: item.storyPoints,
      status: item.status,
      sprintId: item.sprintId,
      sprintCompletedId: item.sprintCompletedId,
      completedAt:
        item.tasks.find((task) => task.status === "DONE")?.completedAt ?? null,
      taskStatuses: item.tasks.map((task) => task.status),
    })),
  });

  return {
    ...stats,
    name: sprint.name,
    startDate: formatCalendarDateString(sprint.startDate),
    endDate: formatCalendarDateString(sprint.endDate),
  };
}

export async function getQaTaskEffort(
  filter: EffortFilter = {},
): Promise<QaTaskEffortView> {
  const rows = await loadEffortRows(filter.projectId);
  const events = effortEventsFromRows({
    tickets: rows.tickets,
    tasks: rows.tasks,
    backlogItems: rows.backlogItems,
  });
  const qa = qaEffortFromEvents(events, filter);
  if (qa.tasks.length === 0) {
    return { ...qa, tasks: [] };
  }

  const workspace = await getCurrentWorkspace();
  const tasks = await prisma.task.findMany({
    where: {
      id: { in: qa.tasks.map((row) => row.taskId) },
      project: { workspaceId: workspace.id },
    },
    select: {
      id: true,
      backlogItem: { select: { code: true, title: true } },
    },
  });
  const meta = new Map(tasks.map((task) => [task.id, task.backlogItem]));

  return {
    ...qa,
    tasks: qa.tasks.map((row) => ({
      ...row,
      code: meta.get(row.taskId)?.code ?? row.taskId,
      title: meta.get(row.taskId)?.title ?? "",
    })),
  };
}

export async function listActiveSprintTasksForUser(
  userId: string,
): Promise<ActiveSprintTaskRow[]> {
  const workspace = await getCurrentWorkspace();
  const tasks = await prisma.task.findMany({
    where: {
      ownerId: userId,
      status: { in: [...ACTIVE_TASK_STATUSES] },
      sprint: { state: "ACTIVE" },
      project: { workspaceId: workspace.id },
    },
    orderBy: { updatedAt: "desc" },
    take: 12,
    select: {
      id: true,
      code: true,
      title: true,
      status: true,
      updatedAt: true,
      backlogItem: { select: { code: true, title: true } },
      sprint: { select: { id: true, name: true } },
    },
  });
  return tasks.map((task) => ({
    id: task.id,
    code: task.code,
    title: task.title,
    status: task.status,
    updatedAt: task.updatedAt.toISOString(),
    backlogItem: task.backlogItem,
    sprint: task.sprint,
  }));
}

export async function listQaInboxTasks(limit = 20): Promise<QaInboxTaskRow[]> {
  const workspace = await getCurrentWorkspace();
  const tasks = await prisma.task.findMany({
    where: {
      sprint: { state: "ACTIVE" },
      project: { workspaceId: workspace.id },
      OR: [
        { status: QA_INBOX_STATUS },
        { kind: "QA", status: { in: ["TODO", "IN_PROGRESS"] } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      id: true,
      code: true,
      title: true,
      status: true,
      updatedAt: true,
      projectId: true,
      backlogItem: { select: { code: true, title: true } },
      sprint: { select: { id: true, name: true } },
      owner: { select: { name: true } },
    },
  });
  return tasks.map((task) => ({
    id: task.id,
    code: task.code,
    title: task.title,
    status: task.status,
    updatedAt: task.updatedAt.toISOString(),
    projectId: task.projectId,
    backlogItem: task.backlogItem,
    sprint: task.sprint,
    owner: task.owner,
  }));
}

export async function listDeveloperMyWorkTasks(
  userId: string,
  limit = 20,
): Promise<DeveloperMyWorkTaskRow[]> {
  const workspace = await getCurrentWorkspace();
  const tasks = await prisma.task.findMany({
    where: {
      ownerId: userId,
      status: { in: [...DEVELOPER_MY_WORK_STATUSES] },
      sprint: { state: "ACTIVE" },
      project: { workspaceId: workspace.id },
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      id: true,
      code: true,
      title: true,
      status: true,
      updatedAt: true,
      projectId: true,
      backlogItem: { select: { code: true, title: true } },
      sprint: { select: { id: true, name: true } },
    },
  });
  return tasks.map((task) => ({
    id: task.id,
    code: task.code,
    title: task.title,
    status: task.status,
    updatedAt: task.updatedAt.toISOString(),
    projectId: task.projectId,
    backlogItem: task.backlogItem,
    sprint: task.sprint,
  }));
}

export async function listUnpulledActiveSprintItems(
  limit = 30,
): Promise<UnpulledSprintItemRow[]> {
  const workspace = await getCurrentWorkspace();
  const activeSprints = await prisma.sprint.findMany({
    where: {
      state: "ACTIVE",
      project: { workspaceId: workspace.id, status: "ACTIVE" },
    },
    select: { id: true, name: true, projectId: true },
  });
  if (activeSprints.length === 0) return [];

  const sprintIds = activeSprints.map((s) => s.id);
  const sprintById = new Map(activeSprints.map((s) => [s.id, s]));

  const [items, activeTasks] = await Promise.all([
    prisma.backlogItem.findMany({
      where: { sprintId: { in: sprintIds } },
      select: {
        id: true,
        projectId: true,
        kind: true,
        code: true,
        title: true,
        severity: true,
        sprintId: true,
      },
      orderBy: [{ rank: "asc" }, { code: "asc" }],
    }),
    prisma.task.findMany({
      where: {
        sprintId: { in: sprintIds },
        status: { in: [...ACTIVE_TASK_STATUSES] },
        kind: "DEV",
      },
      select: { backlogItemId: true },
    }),
  ]);

  const activeItemIds = new Set(activeTasks.map((t) => t.backlogItemId));
  const rows: UnpulledSprintItemRow[] = [];
  for (const item of items) {
    if (!item.sprintId || !isUnpulledSprintItem(item.id, activeItemIds))
      continue;
    const sprint = sprintById.get(item.sprintId);
    if (!sprint) continue;
    rows.push({
      id: item.id,
      projectId: item.projectId,
      kind: item.kind,
      code: item.code,
      title: item.title,
      severity: item.severity,
      sprint: { id: sprint.id, name: sprint.name },
    });
    if (rows.length >= limit) break;
  }
  return rows;
}

export async function getTicketIntakeMetrics(
  projectId?: string,
): Promise<TicketIntakeMetrics> {
  const workspace = await getCurrentWorkspace();
  const rows = await prisma.ticket.findMany({
    where: {
      project: {
        workspaceId: workspace.id,
        ...(projectId ? { id: projectId } : {}),
      },
    },
    select: {
      status: true,
      createdAt: true,
      acknowledgedAt: true,
      acknowledgementEffort: true,
    },
  });
  return computeTicketIntakeMetrics(rows);
}

export async function loadProgressEffortContext(input: {
  projectId?: string;
  sprintId?: string;
  releaseId?: string;
  from?: Date;
  to?: Date;
}) {
  const fallback = await getDefaultProject();
  let project = fallback;
  if (input.projectId) {
    try {
      project = await getProject(input.projectId);
    } catch (error) {
      if (!(error instanceof ServiceError) || error.status !== 404) {
        throw error;
      }
    }
  }

  const [projects, sprints, releases] = await Promise.all([
    listProjects(),
    prisma.sprint.findMany({
      where: { projectId: project.id },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      select: { id: true, name: true, state: true },
    }),
    prisma.release.findMany({
      where: { projectId: project.id },
      orderBy: [{ releaseDate: "desc" }, { createdAt: "desc" }],
      select: { id: true, name: true, status: true },
    }),
  ]);

  const sprintId = sprints.some((row) => row.id === input.sprintId)
    ? input.sprintId
    : undefined;
  const releaseId = releases.some((row) => row.id === input.releaseId)
    ? input.releaseId
    : undefined;

  const [effort, sprintReport] = await Promise.all([
    getEffortAggregate({
      projectId: project.id,
      sprintId,
      releaseId,
      from: input.from,
      to: input.to,
    }),
    sprintId
      ? getSprintReportStats(sprintId).catch((error) => {
          if (error instanceof ServiceError && error.status === 404) {
            return null;
          }
          throw error;
        })
      : Promise.resolve(null),
  ]);

  return {
    project: {
      id: project.id,
      key: project.key,
      name: project.name,
    },
    projects: projects.map((row) => ({
      id: row.id,
      name: `${row.key} · ${row.name}`,
    })),
    sprints: sprints as ReportFilterOption[],
    releases: releases as ReportFilterOption[],
    sprintId: sprintId ?? null,
    releaseId: releaseId ?? null,
    effort,
    sprintReport: sprintId ? sprintReport : null,
  };
}
