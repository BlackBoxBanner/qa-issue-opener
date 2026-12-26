import { recordActivity } from "@/lib/activity-log";
import {
  bangkokTodayDate,
  formatCalendarDateString,
  parseCalendarDateString,
} from "@/lib/bangkok-calendar";
import { prisma } from "@/lib/db";
import { parseOptionalCalendarDate } from "@/lib/issue-dates";
import { notifyUsers } from "@/lib/notifications";
import {
  canAssignSprintItems,
  canPlanSprint,
  type SessionUser,
} from "@/lib/permissions";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { Prisma } from "@/generated/prisma/client";
import { ServiceError } from "@/lib/services/errors";
import {
  assertProjectAcceptsWrites,
  getProject,
} from "@/lib/services/projects";
import {
  assertCanActivateSprint,
  assertCloseDisposition,
  assertSprintTransition,
  canAssignItemsToSprint,
  closeSprintItemPatches,
  SprintRuleError,
  type SprintState,
  type UnfinishedDisposition,
} from "@/lib/sprint-rules";
import { ACTIVE_TASK_STATUSES } from "@/lib/pull-task";
import {
  assertSprintCadence,
  cadenceWindowsToEnsure,
  defaultSprintCadence,
  defaultSprintName,
  defaultSprintWindow,
  numberedSprintName,
  snapSprintHorizon,
  SprintCadenceError,
  sprintEndFromStart,
  type SprintCadence,
} from "@/lib/sprint-schedule";
import { getCurrentWorkspace } from "@/lib/workspace";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import type {
  sprintCadenceSchema,
  sprintCloseSchema,
  sprintCreateSchema,
  sprintUpdateSchema,
} from "@/lib/validators";

type SprintCreateInput = z.infer<typeof sprintCreateSchema>;
type SprintUpdateInput = z.infer<typeof sprintUpdateSchema>;
type SprintCloseInput = z.infer<typeof sprintCloseSchema>;
type SprintCadenceInput = z.infer<typeof sprintCadenceSchema>;

const itemSelect = {
  id: true,
  projectId: true,
  kind: true,
  code: true,
  title: true,
  rank: true,
  status: true,
  storyPoints: true,
  severity: true,
  sprintId: true,
  sprintCompletedId: true,
} as const;

function wrapRule(error: unknown, conflictStatus = 409): never {
  if (error instanceof SprintRuleError) {
    const status = /already has an active sprint/i.test(error.message)
      ? conflictStatus
      : 400;
    throw new ServiceError(error.message, status);
  }
  throw error;
}

function wrapCadence(error: unknown): never {
  if (error instanceof SprintCadenceError) {
    throw new ServiceError(error.message, 400);
  }
  throw error;
}

function cadenceFromProject(project: {
  sprintCadenceStartNumber: number | null;
  sprintCadenceStartDate: Date | null;
  sprintCadenceEndDate: Date | null;
  sprintCadenceHorizonEndDate: Date | null;
  sprintCadenceRepeatEveryDays: number | null;
}): SprintCadence | null {
  if (
    project.sprintCadenceStartNumber == null ||
    project.sprintCadenceStartDate == null ||
    project.sprintCadenceEndDate == null ||
    project.sprintCadenceRepeatEveryDays == null
  ) {
    return null;
  }
  return {
    startNumber: project.sprintCadenceStartNumber,
    startDate: project.sprintCadenceStartDate,
    endDate: project.sprintCadenceEndDate,
    horizonEndDate:
      project.sprintCadenceHorizonEndDate ?? project.sprintCadenceEndDate,
    repeatEveryDays: project.sprintCadenceRepeatEveryDays,
  };
}

function serializeCadence(cadence: SprintCadence | null) {
  if (!cadence) return null;
  return {
    startNumber: cadence.startNumber,
    startDate: formatCalendarDateString(cadence.startDate),
    endDate: formatCalendarDateString(cadence.endDate),
    horizonEndDate: formatCalendarDateString(
      cadence.horizonEndDate ?? cadence.endDate,
    ),
    repeatEveryDays: cadence.repeatEveryDays,
  };
}

async function ensureCadenceSprints(projectId: string, cadence: SprintCadence) {
  const windows = cadenceWindowsToEnsure(cadence, bangkokTodayDate());
  const existing = await prisma.sprint.findMany({
    where: {
      projectId,
      number: { in: windows.map((window) => window.number) },
    },
    select: {
      id: true,
      number: true,
      state: true,
      startDate: true,
      endDate: true,
      _count: { select: { backlogItems: true } },
    },
  });
  const byNumber = new Map(existing.map((row) => [row.number, row]));
  const missing = windows.filter((window) => !byNumber.has(window.number));
  if (missing.length > 0) {
    await prisma.sprint.createMany({
      data: missing.map((window) => ({
        projectId,
        number: window.number,
        name: numberedSprintName(window.number),
        goal: "",
        startDate: window.startDate,
        endDate: window.endDate,
        state: "PLANNED" as const,
      })),
      skipDuplicates: true,
    });
  }
  for (const window of windows) {
    const row = byNumber.get(window.number);
    if (!row || row.state !== "PLANNED" || row._count.backlogItems > 0) {
      continue;
    }
    const sameDates =
      row.startDate.getTime() === window.startDate.getTime() &&
      row.endDate.getTime() === window.endDate.getTime();
    if (sameDates) continue;
    await prisma.sprint.update({
      where: { id: row.id },
      data: {
        startDate: window.startDate,
        endDate: window.endDate,
      },
    });
  }
}

function requirePlanner(user: SessionUser) {
  if (!canPlanSprint(user.role)) {
    throw new ServiceError("Only PM and admin can plan sprints", 403);
  }
}

function requireSprintItemPicker(user: SessionUser) {
  if (!canAssignSprintItems(user.role)) {
    throw new ServiceError(
      "Only QA, developers, PM, and admin can pick sprint items",
      403,
    );
  }
}

function revalidateSprintCaches(projectId: string, sprintId?: string) {
  revalidateIssueCaches();
  revalidatePath("/sprints");
  revalidatePath(`/projects/${projectId}/sprints`);
  revalidatePath(`/projects/${projectId}/backlog`);
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath("/backlog");
  revalidatePath("/board");
  if (sprintId) revalidatePath(`/sprints/${sprintId}`);
}

function serializeSprint<
  T extends {
    startDate: Date;
    endDate: Date;
    createdAt: Date;
    updatedAt: Date;
  },
>(sprint: T) {
  return {
    ...sprint,
    startDate: formatCalendarDateString(sprint.startDate),
    endDate: formatCalendarDateString(sprint.endDate),
    createdAt: sprint.createdAt.toISOString(),
    updatedAt: sprint.updatedAt.toISOString(),
  };
}

function parseRequiredDate(value: string, label: string): Date {
  const parsed = parseCalendarDateString(value);
  if (!parsed) {
    throw new ServiceError(`${label} must be YYYY-MM-DD`, 400);
  }
  return parsed;
}

function assertEndAfterStart(startDate: Date, endDate: Date) {
  if (endDate.getTime() < startDate.getTime()) {
    throw new ServiceError(
      "Sprint end date must be on or after the start date",
      400,
    );
  }
}

function resolveCreateDates(input: SprintCreateInput, now = new Date()) {
  const defaults = defaultSprintWindow(now);
  let startDate = defaults.startDate;
  let endDate = defaults.endDate;
  try {
    if (input.startDate) {
      startDate = parseRequiredDate(input.startDate, "Start date");
      endDate = input.endDate
        ? parseRequiredDate(input.endDate, "End date")
        : sprintEndFromStart(startDate);
    } else if (input.endDate) {
      endDate = parseRequiredDate(input.endDate, "End date");
    }
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw new ServiceError("Invalid calendar date; use YYYY-MM-DD", 400);
  }
  assertEndAfterStart(startDate, endDate);
  return { startDate, endDate };
}

async function workspaceSprintWhere(id?: string) {
  const workspace = await getCurrentWorkspace();
  return {
    ...(id ? { id } : {}),
    project: { workspaceId: workspace.id },
  };
}

async function getSprintRow(id: string) {
  const sprint = await prisma.sprint.findFirst({
    where: await workspaceSprintWhere(id),
    include: {
      project: { select: { id: true, key: true, name: true, status: true } },
    },
  });
  if (!sprint) {
    throw new ServiceError("Sprint not found", 404);
  }
  return sprint;
}

async function findActiveSprintId(projectId: string, excludeId?: string) {
  const active = await prisma.sprint.findFirst({
    where: {
      projectId,
      state: "ACTIVE",
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  return active?.id ?? null;
}

export async function listProjectSprints(
  projectId: string,
  filters: { state?: SprintState },
) {
  const project = await getProject(projectId);
  const cadence = cadenceFromProject(project);
  if (cadence && project.status === "ACTIVE") {
    try {
      assertSprintCadence(cadence);
      await ensureCadenceSprints(project.id, cadence);
    } catch (error) {
      wrapCadence(error);
    }
  }
  const where = {
    projectId: project.id,
    ...(filters.state ? { state: filters.state } : {}),
  };
  const [sprints, last] = await Promise.all([
    prisma.sprint.findMany({
      where,
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      include: {
        _count: { select: { backlogItems: true } },
      },
    }),
    prisma.sprint.aggregate({
      where: { projectId: project.id },
      _max: { number: true },
    }),
  ]);
  const defaults = defaultSprintCadence();
  const startNumber =
    cadence?.startNumber ??
    (last._max.number != null ? last._max.number + 1 : defaults.startNumber);
  return {
    project: {
      id: project.id,
      key: project.key,
      name: project.name,
      status: project.status,
    },
    cadence: serializeCadence(cadence),
    defaults: {
      name: numberedSprintName(startNumber),
      startNumber,
      startDate: formatCalendarDateString(defaults.startDate),
      endDate: formatCalendarDateString(defaults.endDate),
      horizonEndDate: formatCalendarDateString(defaults.endDate),
      repeatEveryDays: defaults.repeatEveryDays,
    },
    sprints: sprints.map(({ _count, ...sprint }) => ({
      ...serializeSprint(sprint),
      itemCount: _count.backlogItems,
    })),
  };
}

export async function saveSprintCadence(
  user: SessionUser,
  projectId: string,
  input: SprintCadenceInput,
) {
  requirePlanner(user);
  const project = await getProject(projectId);
  assertProjectAcceptsWrites(project);
  const snapped = snapSprintHorizon(
    input.startDate,
    input.endDate,
    input.repeatEveryDays,
  );
  if (!snapped) {
    throw new ServiceError("Use YYYY-MM-DD", 400);
  }
  const startDate = parseRequiredDate(snapped.start, "Start date");
  const endDate = parseRequiredDate(snapped.firstSprintEnd, "End date");
  const horizonEndDate = parseRequiredDate(snapped.end, "End date");
  const cadence: SprintCadence = {
    startNumber: input.startNumber,
    startDate,
    endDate,
    horizonEndDate,
    repeatEveryDays: input.repeatEveryDays,
  };
  try {
    assertSprintCadence(cadence);
  } catch (error) {
    wrapCadence(error);
  }
  await prisma.project.update({
    where: { id: project.id },
    data: {
      sprintCadenceStartNumber: cadence.startNumber,
      sprintCadenceStartDate: cadence.startDate,
      sprintCadenceEndDate: cadence.endDate,
      sprintCadenceHorizonEndDate: cadence.horizonEndDate ?? cadence.endDate,
      sprintCadenceRepeatEveryDays: cadence.repeatEveryDays,
    },
  });
  await ensureCadenceSprints(project.id, cadence);
  await recordActivity({
    actorId: user.id,
    action: "sprint.cadence",
    targetType: "project",
    targetId: project.id,
    summary: `Set sprint cadence from Sprint ${cadence.startNumber}`,
  });
  revalidateSprintCaches(project.id);
  return listProjectSprints(project.id, {});
}

export async function getSprint(id: string) {
  const sprint = await getSprintRow(id);
  const [items, candidates, plannedSprints, activeTasks] = await Promise.all([
    prisma.backlogItem.findMany({
      where: { sprintId: sprint.id },
      select: itemSelect,
      orderBy: [{ rank: "asc" }, { code: "asc" }],
    }),
    prisma.backlogItem.findMany({
      where: { projectId: sprint.projectId, sprintId: null },
      select: itemSelect,
      orderBy: [{ rank: "asc" }, { code: "asc" }],
      take: 200,
    }),
    prisma.sprint.findMany({
      where: {
        projectId: sprint.projectId,
        state: "PLANNED",
        id: { not: sprint.id },
      },
      orderBy: [{ startDate: "asc" }],
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        state: true,
      },
    }),
    prisma.task.findMany({
      where: { sprintId: sprint.id },
      select: {
        id: true,
        code: true,
        kind: true,
        status: true,
        ownerId: true,
        backlogItemId: true,
        owner: { select: { id: true, name: true } },
      },
    }),
  ]);
  const sprintTasks = activeTasks;
  const liveTasks = sprintTasks.filter((task) =>
    (ACTIVE_TASK_STATUSES as readonly string[]).includes(task.status),
  );
  const activeByItem = new Map<string, (typeof liveTasks)[number]>();
  for (const task of liveTasks) {
    const current = activeByItem.get(task.backlogItemId);
    if (!current || task.kind === "DEV") {
      activeByItem.set(task.backlogItemId, task);
    }
  }
  return {
    sprint: serializeSprint(sprint),
    items: items.map((item) => ({
      ...item,
      activeTask: activeByItem.get(item.id) ?? null,
      activeTasks: liveTasks.filter((task) => task.backlogItemId === item.id),
      taskStatuses: sprintTasks
        .filter((task) => task.backlogItemId === item.id)
        .map((task) => task.status),
    })),
    candidates: candidates.map((item) => ({
      ...item,
      taskStatuses: [] as string[],
    })),
    plannedSprints: plannedSprints.map((row) => ({
      ...row,
      startDate: formatCalendarDateString(row.startDate),
      endDate: formatCalendarDateString(row.endDate),
    })),
  };
}

export async function createSprint(
  user: SessionUser,
  projectId: string,
  input: SprintCreateInput,
) {
  requirePlanner(user);
  const project = await getProject(projectId);
  assertProjectAcceptsWrites(project);
  const { startDate, endDate } = resolveCreateDates(input);
  const name = input.name?.trim() || defaultSprintName(startDate);
  let sprint;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const last = await prisma.sprint.aggregate({
      where: { projectId: project.id },
      _max: { number: true },
    });
    try {
      sprint = await prisma.sprint.create({
        data: {
          projectId: project.id,
          number: (last._max.number ?? 0) + 1,
          name,
          goal: input.goal ?? "",
          startDate,
          endDate,
          state: "PLANNED",
        },
        include: {
          project: { select: { id: true, key: true, name: true, status: true } },
        },
      });
      break;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        attempt < 2
      ) {
        continue;
      }
      throw error;
    }
  }
  if (!sprint) {
    throw new ServiceError("Failed to create sprint", 500);
  }
  await recordActivity({
    actorId: user.id,
    action: "sprint.create",
    targetType: "sprint",
    targetId: sprint.id,
    summary: `Created sprint “${sprint.name}”`,
  });
  revalidateSprintCaches(project.id, sprint.id);
  return serializeSprint(sprint);
}

export async function updateSprint(
  user: SessionUser,
  id: string,
  input: SprintUpdateInput,
) {
  requirePlanner(user);
  const existing = await getSprintRow(id);
  assertProjectAcceptsWrites(existing.project);
  const keys = Object.entries(input).filter(([, value]) => value !== undefined);
  if (keys.length === 0) {
    throw new ServiceError("Nothing to update", 400);
  }
  const wantsDates =
    input.startDate !== undefined || input.endDate !== undefined;
  if (wantsDates && existing.state !== "PLANNED") {
    throw new ServiceError(
      "Dates can only be changed on a planned sprint",
      400,
    );
  }

  let startDate = existing.startDate;
  let endDate = existing.endDate;
  if (wantsDates) {
    try {
      if (input.startDate !== undefined) {
        startDate =
          parseOptionalCalendarDate(input.startDate) ?? existing.startDate;
      }
      if (input.endDate !== undefined) {
        endDate = parseOptionalCalendarDate(input.endDate) ?? existing.endDate;
      } else if (input.startDate) {
        endDate = sprintEndFromStart(startDate);
      }
    } catch {
      throw new ServiceError("Invalid calendar date; use YYYY-MM-DD", 400);
    }
    assertEndAfterStart(startDate, endDate);
  }

  const sprint = await prisma.sprint.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.goal !== undefined ? { goal: input.goal } : {}),
      ...(wantsDates ? { startDate, endDate } : {}),
    },
    include: {
      project: { select: { id: true, key: true, name: true, status: true } },
    },
  });
  await recordActivity({
    actorId: user.id,
    action: "sprint.update",
    targetType: "sprint",
    targetId: sprint.id,
    summary: `Updated sprint “${sprint.name}”`,
  });
  revalidateSprintCaches(existing.projectId, sprint.id);
  return serializeSprint(sprint);
}

export async function startSprint(user: SessionUser, id: string) {
  requirePlanner(user);
  const existing = await getSprintRow(id);
  assertProjectAcceptsWrites(existing.project);
  try {
    assertSprintTransition(existing.state, "ACTIVE");
  } catch (error) {
    wrapRule(error);
  }
  const activeId = await findActiveSprintId(existing.projectId);
  try {
    assertCanActivateSprint(activeId, existing.id);
  } catch (error) {
    wrapRule(error);
  }
  try {
    const sprint = await prisma.sprint.update({
      where: { id },
      data: { state: "ACTIVE" },
      include: {
        project: { select: { id: true, key: true, name: true, status: true } },
      },
    });
    await recordActivity({
      actorId: user.id,
      action: "sprint.start",
      targetType: "sprint",
      targetId: sprint.id,
      summary: `Started sprint “${sprint.name}”`,
    });
    revalidateSprintCaches(existing.projectId, sprint.id);
    return serializeSprint(sprint);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ServiceError("Project already has an active sprint", 409);
    }
    throw error;
  }
}

function closeDisposition(input: SprintCloseInput): UnfinishedDisposition {
  if (input.unfinished === "planned_sprint") {
    if (!input.targetSprintId) {
      throw new ServiceError(
        "Choose a planned sprint for unfinished items",
        400,
      );
    }
    return { kind: "planned_sprint", targetSprintId: input.targetSprintId };
  }
  return { kind: "backlog" };
}

export async function closeSprint(
  user: SessionUser,
  id: string,
  input: SprintCloseInput,
) {
  requirePlanner(user);
  const existing = await getSprintRow(id);
  try {
    assertSprintTransition(existing.state, "CLOSED");
  } catch (error) {
    wrapRule(error);
  }
  const unfinished = closeDisposition(input);
  const items = await prisma.backlogItem.findMany({
    where: { sprintId: existing.id },
    select: {
      id: true,
      tasks: {
        where: { sprintId: existing.id },
        select: { status: true },
      },
    },
  });
  let target: {
    id: string;
    state: SprintState;
    projectId: string;
  } | null = null;
  if (unfinished.kind === "planned_sprint") {
    const row = await prisma.sprint.findFirst({
      where: {
        id: unfinished.targetSprintId,
        project: { workspaceId: (await getCurrentWorkspace()).id },
      },
      select: { id: true, state: true, projectId: true },
    });
    target = row;
  }
  try {
    assertCloseDisposition(unfinished, target, existing.projectId, existing.id);
  } catch (error) {
    wrapRule(error);
  }
  const patches = closeSprintItemPatches(
    items.map((item) => ({
      id: item.id,
      taskStatuses: item.tasks.map((task) => task.status),
    })),
    existing.id,
    unfinished,
  );
  const unfinishedIds = patches
    .filter((patch) => patch.sprintCompletedId == null)
    .map((patch) => patch.id);

  await prisma.$transaction(async (tx) => {
    const groups = new Map<
      string,
      { sprintId: string | null; sprintCompletedId: string | null; ids: string[] }
    >();
    for (const patch of patches) {
      const key = `${patch.sprintId ?? ""}|${patch.sprintCompletedId ?? ""}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          sprintId: patch.sprintId,
          sprintCompletedId: patch.sprintCompletedId,
          ids: [],
        };
        groups.set(key, group);
      }
      group.ids.push(patch.id);
    }
    await Promise.all(
      [...groups.values()].map((group) =>
        tx.backlogItem.updateMany({
          where: { id: { in: group.ids } },
          data: {
            sprintId: group.sprintId,
            sprintCompletedId: group.sprintCompletedId,
          },
        }),
      ),
    );
    if (unfinishedIds.length > 0) {
      await tx.task.updateMany({
        where: {
          sprintId: existing.id,
          backlogItemId: { in: unfinishedIds },
          status: { in: [...ACTIVE_TASK_STATUSES] },
        },
        data: { status: "CANCELLED" },
      });
    }
    await tx.sprint.update({
      where: { id: existing.id },
      data: { state: "CLOSED" },
    });
  });
  await recordActivity({
    actorId: user.id,
    action: "sprint.close",
    targetType: "sprint",
    targetId: existing.id,
    summary: `Closed sprint “${existing.name}”`,
  });
  revalidateSprintCaches(existing.projectId, existing.id);
  return getSprint(existing.id);
}

export async function assignBacklogItems(
  user: SessionUser,
  sprintId: string,
  itemIds: string[],
) {
  requireSprintItemPicker(user);
  const sprint = await getSprintRow(sprintId);
  if (!canAssignItemsToSprint(sprint.state)) {
    throw new ServiceError("Cannot add items to a closed sprint", 400);
  }
  assertProjectAcceptsWrites(sprint.project);
  const uniqueIds = [...new Set(itemIds)];
  const items = await prisma.backlogItem.findMany({
    where: {
      id: { in: uniqueIds },
      project: { workspaceId: (await getCurrentWorkspace()).id },
    },
    select: {
      id: true,
      code: true,
      title: true,
      projectId: true,
      sprintId: true,
      assigneeId: true,
      createdById: true,
    },
  });
  if (items.length !== uniqueIds.length) {
    throw new ServiceError("Backlog item not found", 404);
  }
  for (const item of items) {
    if (item.projectId !== sprint.projectId) {
      throw new ServiceError(
        "Backlog item must belong to the same project",
        400,
      );
    }
  }
  await prisma.$transaction([
    prisma.backlogItem.updateMany({
      where: { id: { in: uniqueIds } },
      data: { sprintId: sprint.id },
    }),
    prisma.task.updateMany({
      where: { backlogItemId: { in: uniqueIds }, sprintId: null },
      data: { sprintId: sprint.id },
    }),
  ]);
  await Promise.all(
    items.map(async (item) => {
      if (item.sprintId === sprint.id) return;
      const recipients = new Set<string>();
      if (item.assigneeId && item.assigneeId !== user.id) {
        recipients.add(item.assigneeId);
      }
      if (item.createdById !== user.id) {
        recipients.add(item.createdById);
      }
      if (recipients.size === 0) return;
      try {
        await notifyUsers([...recipients], {
          backlogItemId: item.id,
          type: "SPRINT_ASSIGNED",
          title: "Assigned to sprint",
          body: `“${item.code}” was assigned to ${sprint.name}`,
        });
      } catch (err) {
        console.error("[sprint.assign] notification failed", err);
      }
    }),
  );
  await recordActivity({
    actorId: user.id,
    action: "sprint.assign",
    targetType: "sprint",
    targetId: sprint.id,
    summary: `Assigned ${uniqueIds.length} item(s) to “${sprint.name}”`,
  });
  revalidateSprintCaches(sprint.projectId, sprint.id);
  for (const item of items) {
    revalidatePath(`/backlog/${item.id}`);
  }
  return getSprint(sprint.id);
}

export async function unassignBacklogItems(
  user: SessionUser,
  sprintId: string,
  itemIds: string[],
) {
  requireSprintItemPicker(user);
  const sprint = await getSprintRow(sprintId);
  assertProjectAcceptsWrites(sprint.project);
  if (!canAssignItemsToSprint(sprint.state)) {
    throw new ServiceError("Cannot remove items from a closed sprint", 400);
  }
  const uniqueIds = [...new Set(itemIds)];
  const removedCount = await prisma.$transaction(async (tx) => {
    const matchingItems = await tx.backlogItem.findMany({
      where: { id: { in: uniqueIds }, sprintId: sprint.id },
      select: { id: true },
    });
    if (matchingItems.length === 0) {
      return 0;
    }
    const matchingIds = matchingItems.map((item) => item.id);
    await tx.backlogItem.updateMany({
      where: { id: { in: matchingIds }, sprintId: sprint.id },
      data: { sprintId: null },
    });
    await tx.task.updateMany({
      where: {
        backlogItemId: { in: matchingIds },
        sprintId: sprint.id,
        status: { not: "DONE" },
      },
      data: { sprintId: null },
    });
    return matchingIds.length;
  });
  if (removedCount === 0) {
    throw new ServiceError("No matching sprint items to remove", 400);
  }
  await recordActivity({
    actorId: user.id,
    action: "sprint.unassign",
    targetType: "sprint",
    targetId: sprint.id,
    summary: `Removed ${removedCount} item(s) from “${sprint.name}”`,
  });
  revalidateSprintCaches(sprint.projectId, sprint.id);
  for (const id of uniqueIds) {
    revalidatePath(`/backlog/${id}`);
  }
  return getSprint(sprint.id);
}
