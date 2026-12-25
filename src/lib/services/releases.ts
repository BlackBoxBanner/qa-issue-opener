import { recordActivity } from "@/lib/activity-log";
import { sprintScopedTaskStatuses } from "@/lib/backlog-progress";
import {
  bangkokTodayDate,
  formatCalendarDateString,
  parseCalendarDateString,
} from "@/lib/bangkok-calendar";
import { prisma } from "@/lib/db";
import {
  canManageReleases,
  canPlanReleaseDate,
  type SessionUser,
} from "@/lib/permissions";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import {
  ReleaseRuleError,
  assertCanAssignRelease,
  assertReleaseTransition,
  isReleaseStatus,
  releaseAssignmentStamps,
  type ReleaseAssignmentTarget,
  type ReleaseStatus,
} from "@/lib/release-rules";
import { ServiceError } from "@/lib/services/errors";
import {
  assertProjectAcceptsWrites,
  getProject,
} from "@/lib/services/projects";
import { getCurrentWorkspace } from "@/lib/workspace";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import type {
  releaseAssignSchema,
  releaseCreateSchema,
  releaseUpdateSchema,
} from "@/lib/validators";

type ReleaseCreateInput = z.infer<typeof releaseCreateSchema>;
type ReleaseUpdateInput = z.infer<typeof releaseUpdateSchema>;
type ReleaseAssignInput = z.infer<typeof releaseAssignSchema>;

const taskSelect = {
  id: true,
  code: true,
  title: true,
  backlogItemId: true,
  sprintId: true,
  projectId: true,
  ownerId: true,
  status: true,
  completedAt: true,
  releaseId: true,
  owner: { select: { id: true, name: true } },
  backlogItem: {
    select: {
      id: true,
      kind: true,
      code: true,
      title: true,
      status: true,
      sprintId: true,
      sprintCompletedId: true,
      releaseId: true,
    },
  },
  sprint: { select: { id: true, name: true, state: true } },
} as const;

const itemSelect = {
  id: true,
  projectId: true,
  kind: true,
  code: true,
  title: true,
  status: true,
  sprintId: true,
  sprintCompletedId: true,
  releaseId: true,
  sprint: { select: { id: true, name: true } },
  sprintCompleted: { select: { id: true, name: true } },
  tasks: { select: { sprintId: true, status: true } },
} as const;

function wrapRule(error: unknown): never {
  if (error instanceof ReleaseRuleError) {
    const forbidden = /only pm and admin/i.test(error.message);
    throw new ServiceError(error.message, forbidden ? 403 : 400);
  }
  throw error;
}

function requireManager(user: SessionUser) {
  if (!canManageReleases(user.role)) {
    throw new ServiceError(
      "Only PM and admin can manage releases",
      403,
    );
  }
}

function requireReleaseDatePlanner(user: SessionUser) {
  if (!canPlanReleaseDate(user.role)) {
    throw new ServiceError(
      "Only developers, PM, and admin can plan release dates",
      403,
    );
  }
}

function revalidateReleaseCaches(projectId: string, releaseId?: string) {
  revalidateIssueCaches();
  revalidatePath("/releases");
  revalidatePath(`/projects/${projectId}/releases`);
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath(`/projects/${projectId}/backlog`);
  if (releaseId) revalidatePath(`/releases/${releaseId}`);
}

function serializeRelease<
  T extends {
    releaseDate: Date;
    createdAt: Date;
    updatedAt: Date;
  },
>(release: T) {
  return {
    ...release,
    releaseDate: formatCalendarDateString(release.releaseDate),
    createdAt: release.createdAt.toISOString(),
    updatedAt: release.updatedAt.toISOString(),
  };
}

function parseRequiredDate(value: string, label: string): Date {
  const parsed = parseCalendarDateString(value);
  if (!parsed) {
    throw new ServiceError(`${label} must be YYYY-MM-DD`, 400);
  }
  return parsed;
}

function defaultReleaseName(releaseDate: Date): string {
  return `Release ${formatCalendarDateString(releaseDate)}`;
}

async function workspaceReleaseWhere(id?: string) {
  const workspace = await getCurrentWorkspace();
  return {
    ...(id ? { id } : {}),
    project: { workspaceId: workspace.id },
  };
}

async function getReleaseRow(id: string) {
  const release = await prisma.release.findFirst({
    where: await workspaceReleaseWhere(id),
    include: {
      project: { select: { id: true, key: true, name: true, status: true } },
    },
  });
  if (!release) {
    throw new ServiceError("Release not found", 404);
  }
  return release;
}

function toTaskTarget(task: {
  id: string;
  backlogItemId: string;
  projectId: string;
  status: string;
  sprintId: string | null;
  backlogItem: {
    kind: "PBI" | "BUG";
    status: string;
    sprintId: string | null;
    sprintCompletedId: string | null;
  };
}): ReleaseAssignmentTarget {
  return {
    kind: "task",
    id: task.id,
    backlogItemId: task.backlogItemId,
    projectId: task.projectId,
    status: task.status,
    sprintId: task.sprintId ?? task.backlogItem.sprintId,
    sprintCompletedId: task.backlogItem.sprintCompletedId,
    itemKind: task.backlogItem.kind,
    itemStatus: task.backlogItem.status,
    hasDoneTask: task.status === "DONE",
  };
}

function toItemTarget(
  item: {
    id: string;
    projectId: string;
    kind: "PBI" | "BUG";
    status: string;
    sprintId: string | null;
    sprintCompletedId: string | null;
  },
  hasDoneTask: boolean,
): ReleaseAssignmentTarget {
  return {
    kind: "backlog_item",
    id: item.id,
    backlogItemId: item.id,
    projectId: item.projectId,
    status: item.status,
    sprintId: item.sprintId,
    sprintCompletedId: item.sprintCompletedId,
    itemKind: item.kind,
    itemStatus: item.status,
    hasDoneTask,
  };
}

export async function listProjectReleases(
  projectId: string,
  filters: { status?: ReleaseStatus },
) {
  const project = await getProject(projectId);
  const releases = await prisma.release.findMany({
    where: {
      projectId: project.id,
      ...(filters.status ? { status: filters.status } : {}),
    },
    orderBy: [{ releaseDate: "desc" }, { createdAt: "desc" }],
    include: {
      _count: { select: { backlogItems: true, tasks: true } },
    },
  });
  const today = bangkokTodayDate();
  return {
    project: {
      id: project.id,
      key: project.key,
      name: project.name,
      status: project.status,
    },
    defaults: {
      name: defaultReleaseName(today),
      releaseDate: formatCalendarDateString(today),
    },
    releases: releases.map(({ _count, ...release }) => ({
      ...serializeRelease(release),
      itemCount: _count.backlogItems,
      taskCount: _count.tasks,
    })),
  };
}

export async function getRelease(id: string) {
  const release = await getReleaseRow(id);
  const [tasks, items, candidateTasks, candidateItems] = await Promise.all([
    prisma.task.findMany({
      where: { releaseId: release.id },
      select: taskSelect,
      orderBy: [{ completedAt: "desc" }, { updatedAt: "desc" }],
    }),
    prisma.backlogItem.findMany({
      where: { releaseId: release.id },
      select: itemSelect,
      orderBy: [{ code: "asc" }],
    }),
    prisma.task.findMany({
      where: {
        projectId: release.projectId,
        status: "DONE",
        OR: [{ releaseId: null }, { releaseId: { not: release.id } }],
      },
      select: taskSelect,
      orderBy: [{ completedAt: "desc" }, { updatedAt: "desc" }],
      take: 200,
    }),
    prisma.backlogItem.findMany({
      where: {
        projectId: release.projectId,
        OR: [{ releaseId: null }, { releaseId: { not: release.id } }],
        tasks: { some: { status: "DONE" } },
      },
      select: itemSelect,
      orderBy: [{ code: "asc" }],
      take: 200,
    }),
  ]);

  return {
    release: serializeRelease(release),
    tasks: tasks.map((task) => ({
      ...task,
      completedAt: task.completedAt?.toISOString() ?? null,
    })),
    items: items.map(({ tasks: itemTasks, ...item }) => ({
      ...item,
      taskStatuses: sprintScopedTaskStatuses(
        item.sprintId,
        item.sprintCompletedId,
        itemTasks,
      ),
    })),
    candidates: {
      tasks: candidateTasks.map((task) => ({
        ...task,
        completedAt: task.completedAt?.toISOString() ?? null,
      })),
      items: candidateItems.map(({ tasks: itemTasks, ...item }) => {
        const doneTaskCount = itemTasks.filter(
          (task) => task.status === "DONE",
        ).length;
        return {
          ...item,
          taskStatuses: sprintScopedTaskStatuses(
            item.sprintId,
            item.sprintCompletedId,
            itemTasks,
          ),
          hasDoneTask: doneTaskCount > 0,
          doneTaskCount,
        };
      }),
    },
  };
}

export async function createRelease(
  user: SessionUser,
  projectId: string,
  input: ReleaseCreateInput,
) {
  requireReleaseDatePlanner(user);
  if (input.status && input.status !== "PLANNED" && !canManageReleases(user.role)) {
    throw new ServiceError("Only PM and admin can manage releases", 403);
  }
  const project = await getProject(projectId);
  assertProjectAcceptsWrites(project);
  const releaseDate = input.releaseDate
    ? parseRequiredDate(input.releaseDate, "Release date")
    : bangkokTodayDate();
  const name = input.name?.trim() || defaultReleaseName(releaseDate);
  const status = input.status ?? "PLANNED";
  const release = await prisma.release.create({
    data: {
      projectId: project.id,
      name,
      releaseDate,
      status,
    },
    include: {
      project: { select: { id: true, key: true, name: true, status: true } },
    },
  });
  await recordActivity({
    actorId: user.id,
    action: "release.create",
    targetType: "release",
    targetId: release.id,
    summary: `Created release “${release.name}”`,
  });
  revalidateReleaseCaches(project.id, release.id);
  return serializeRelease(release);
}

export async function updateRelease(
  user: SessionUser,
  id: string,
  input: ReleaseUpdateInput,
) {
  const existing = await getReleaseRow(id);
  const changingStatus =
    input.status !== undefined && input.status !== existing.status;
  if (changingStatus) {
    requireManager(user);
  } else {
    requireReleaseDatePlanner(user);
  }
  assertProjectAcceptsWrites(existing.project);
  const keys = Object.entries(input).filter(([, value]) => value !== undefined);
  if (keys.length === 0) {
    throw new ServiceError("Nothing to update", 400);
  }
  if (input.status && input.status !== existing.status) {
    try {
      assertReleaseTransition(existing.status, input.status);
    } catch (error) {
      wrapRule(error);
    }
  }

  const releaseDate = input.releaseDate
    ? parseRequiredDate(input.releaseDate, "Release date")
    : undefined;
  const isShipping = input.status === "SHIPPED" && existing.status !== "SHIPPED";

  const linkedItemIds = isShipping
    ? (
        await prisma.backlogItem.findMany({
          where: { releaseId: id, status: { not: "CLOSED" } },
          select: { id: true },
        })
      ).map((row) => row.id)
    : [];

  const [release] = await prisma.$transaction([
    prisma.release.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(releaseDate !== undefined ? { releaseDate } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      include: {
        project: { select: { id: true, key: true, name: true, status: true } },
      },
    }),
    ...(linkedItemIds.length > 0
      ? [
          prisma.backlogItem.updateMany({
            where: { id: { in: linkedItemIds } },
            data: { status: "RESOLVED" },
          }),
        ]
      : []),
  ]);

  await recordActivity({
    actorId: user.id,
    action: "release.update",
    targetType: "release",
    targetId: release.id,
    summary:
      isShipping && linkedItemIds.length > 0
        ? `Shipped release “${release.name}” and marked ${linkedItemIds.length} backlog item(s) Resolved`
        : `Updated release “${release.name}”`,
  });
  revalidateReleaseCaches(existing.projectId, release.id);
  for (const itemId of linkedItemIds) {
    revalidatePath(`/backlog/${itemId}`);
  }
  return serializeRelease(release);
}

export async function assignReleaseWork(
  user: SessionUser,
  id: string,
  input: ReleaseAssignInput,
) {
  requireManager(user);
  const release = await getReleaseRow(id);
  assertProjectAcceptsWrites(release.project);

  const taskIds = [...new Set(input.taskIds ?? [])];
  const backlogItemIds = [...new Set(input.backlogItemIds ?? [])];
  if (taskIds.length === 0 && backlogItemIds.length === 0) {
    throw new ServiceError("Choose at least one task or backlog item", 400);
  }

  const [tasks, items] = await Promise.all([
    taskIds.length
      ? prisma.task.findMany({
          where: { id: { in: taskIds }, projectId: release.projectId },
          select: {
            id: true,
            backlogItemId: true,
            projectId: true,
            status: true,
            sprintId: true,
            backlogItem: {
              select: {
                kind: true,
                status: true,
                sprintId: true,
                sprintCompletedId: true,
                code: true,
              },
            },
          },
        })
      : Promise.resolve([]),
    backlogItemIds.length
      ? prisma.backlogItem.findMany({
          where: { id: { in: backlogItemIds }, projectId: release.projectId },
          select: {
            id: true,
            projectId: true,
            kind: true,
            status: true,
            sprintId: true,
            sprintCompletedId: true,
            code: true,
            tasks: {
              where: { status: "DONE" },
              select: { id: true },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  if (tasks.length !== taskIds.length) {
    throw new ServiceError("Task not found", 404);
  }
  if (items.length !== backlogItemIds.length) {
    throw new ServiceError("Backlog item not found", 404);
  }

  const stampTaskIds = new Set<string>();
  const stampItemIds = new Set<string>();
  const codes: string[] = [];

  for (const task of tasks) {
    try {
      assertCanAssignRelease({
        role: user.role,
        projectStatus: release.project.status,
        release,
        target: toTaskTarget(task),
      });
    } catch (error) {
      wrapRule(error);
    }
    const stamps = releaseAssignmentStamps({
      kind: "task",
      taskId: task.id,
      backlogItemId: task.backlogItemId,
      doneTaskIds: [task.id],
    });
    stamps.taskIds.forEach((taskId) => stampTaskIds.add(taskId));
    stampItemIds.add(stamps.backlogItemId);
    codes.push(task.backlogItem.code);
  }

  for (const item of items) {
    try {
      assertCanAssignRelease({
        role: user.role,
        projectStatus: release.project.status,
        release,
        target: toItemTarget(item, item.tasks.length > 0),
      });
    } catch (error) {
      wrapRule(error);
    }
    const stamps = releaseAssignmentStamps({
      kind: "backlog_item",
      backlogItemId: item.id,
      doneTaskIds: item.tasks.map((task) => task.id),
    });
    stamps.taskIds.forEach((taskId) => stampTaskIds.add(taskId));
    stampItemIds.add(stamps.backlogItemId);
    codes.push(item.code);
  }

  await prisma.$transaction([
    ...(stampTaskIds.size
      ? [
          prisma.task.updateMany({
            where: { id: { in: [...stampTaskIds] } },
            data: { releaseId: release.id },
          }),
        ]
      : []),
    ...(stampItemIds.size
      ? [
          prisma.backlogItem.updateMany({
            where: { id: { in: [...stampItemIds] } },
            data: { releaseId: release.id },
          }),
        ]
      : []),
  ]);

  await recordActivity({
    actorId: user.id,
    action: "release.assign",
    targetType: "release",
    targetId: release.id,
    summary: `Assigned ${codes.join(", ")} to “${release.name}”`,
  });
  revalidateReleaseCaches(release.projectId, release.id);
  for (const itemId of stampItemIds) {
    revalidatePath(`/backlog/${itemId}`);
  }
  for (const taskId of stampTaskIds) {
    revalidatePath(`/tasks/${taskId}`);
  }
  return getRelease(release.id);
}

export async function unassignReleaseWork(
  user: SessionUser,
  id: string,
  input: ReleaseAssignInput,
) {
  requireManager(user);
  const release = await getReleaseRow(id);
  assertProjectAcceptsWrites(release.project);
  if (release.status !== "PLANNED") {
    throw new ServiceError(
      "Only PLANNED releases can have work unassigned",
      400,
    );
  }

  const taskIds = [...new Set(input.taskIds ?? [])];
  const backlogItemIds = [...new Set(input.backlogItemIds ?? [])];
  if (taskIds.length === 0 && backlogItemIds.length === 0) {
    throw new ServiceError("Choose at least one task or backlog item", 400);
  }

  await prisma.$transaction([
    ...(taskIds.length
      ? [
          prisma.task.updateMany({
            where: { id: { in: taskIds }, releaseId: release.id },
            data: { releaseId: null },
          }),
        ]
      : []),
    ...(backlogItemIds.length
      ? [
          prisma.backlogItem.updateMany({
            where: { id: { in: backlogItemIds }, releaseId: release.id },
            data: { releaseId: null },
          }),
        ]
      : []),
  ]);

  await recordActivity({
    actorId: user.id,
    action: "release.update",
    targetType: "release",
    targetId: release.id,
    summary: `Unassigned work from “${release.name}”`,
  });
  revalidateReleaseCaches(release.projectId, release.id);
  for (const itemId of backlogItemIds) {
    revalidatePath(`/backlog/${itemId}`);
  }
  for (const taskId of taskIds) {
    revalidatePath(`/tasks/${taskId}`);
  }
  return getRelease(release.id);
}

export function parseReleaseStatusFilter(
  value: string | null,
): ReleaseStatus | undefined {
  if (!value) return undefined;
  return isReleaseStatus(value) ? value : undefined;
}
