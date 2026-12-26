import { recordActivity } from "@/lib/activity-log";
import {
  bangkokTodayDate,
  formatCalendarDateString,
} from "@/lib/bangkok-calendar";
import {
  assertCanCreateTask,
  assertCanCreateTaskBase,
  defaultTaskDetails,
  defaultTaskStatus,
  defaultTaskTitle,
  isTaskKind,
  nextStatusAfterDevComplete,
  resolveCreateTaskStatus,
  taskKindForRole,
  type TaskKind,
} from "@/lib/create-task";
import { prisma } from "@/lib/db";
import { parseOptionalCalendarDate } from "@/lib/issue-dates";
import { createNotification, notifyUsers } from "@/lib/notifications";
import {
  canAssignTask,
  canClaimTask,
  canCreateBacklogTask,
  canDeleteTask,
  canPullBacklogItem,
  canReleaseTask,
  canTestTask,
  type SessionUser,
} from "@/lib/permissions";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { Prisma } from "@/generated/prisma/client";
import { ServiceError } from "@/lib/services/errors";
import {
  assertProjectAcceptsWrites,
  getProject,
} from "@/lib/services/projects";
import { formatBacklogTaskCode, formatTaskCode } from "@/lib/task-code";
import { nextWorkLogRound, summarizeWorkLogs } from "@/lib/task-work-log";
import {
  ACTIVE_TASK_STATUSES,
  assertCanChangeTaskStatus,
  assertCanUpdateTaskFields,
  completedAtForStatus,
  isTaskStatus,
  PullTaskError,
  type TaskStatus,
} from "@/lib/pull-task";
import {
  assertQaHasTestCases,
  QaLoopError,
  assertCanHandoffToQa,
  assertCanRecordQaResult,
  completedAtForQaResult,
  resolveDevTaskTargetId,
  type QaResult,
} from "@/lib/qa-loop";
import {
  effortHoursToMinutes,
  effortMinutesToHours,
  parseReportingEffortMinutes,
} from "@/lib/ticket-workflow";
import { getCurrentWorkspace } from "@/lib/workspace";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import type { taskCreateSchema, taskUpdateSchema } from "@/lib/validators";

type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;
type TaskCreateInput = z.infer<typeof taskCreateSchema>;

const userSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
} as const;

const backlogSelect = {
  id: true,
  projectId: true,
  kind: true,
  code: true,
  title: true,
  rank: true,
  severity: true,
  storyPoints: true,
  sprintId: true,
} as const;

const backlogDetailSelect = {
  ...backlogSelect,
  description: true,
  userStory: true,
  functionalRequirements: true,
  reproductionSteps: true,
  expectedResult: true,
  actualResult: true,
  findings: true,
  mediaUrls: true,
  scope: true,
  createdById: true,
  createdBy: { select: userSelect },
} as const;

const taskSourceTicketSelect = {
  id: true,
  title: true,
  description: true,
  analysisNotes: true,
  requestById: true,
  recordById: true,
  affectedAudience: true,
  affectedAudienceOther: true,
  affectedReach: true,
  affectedEmotion: true,
  screenshotUrls: true,
  wireframeUrls: true,
  videoUrls: true,
  issueNotes: true,
  requestBy: { select: userSelect },
  recordBy: { select: userSelect },
} as const;

const relatedTaskSelect = {
  id: true,
  code: true,
  kind: true,
  status: true,
  title: true,
  ownerId: true,
  owner: { select: userSelect },
} as const;

const taskInclude = {
  owner: { select: userSelect },
  sourceTask: { select: relatedTaskSelect },
  followUpTasks: {
    select: relatedTaskSelect,
    orderBy: { createdAt: "desc" as const },
  },
  backlogItem: { select: backlogSelect },
  sprint: {
    select: {
      id: true,
      name: true,
      number: true,
      state: true,
      startDate: true,
      endDate: true,
    },
  },
  project: { select: { id: true, key: true, name: true, status: true } },
  release: {
    select: {
      id: true,
      name: true,
      releaseDate: true,
      status: true,
    },
  },
} as const;

function wrapPull(error: unknown): never {
  if (error instanceof PullTaskError || error instanceof QaLoopError) {
    const forbidden =
      /only developers and admins/i.test(error.message) ||
      /only qa, developers, pm, and admins/i.test(error.message) ||
      /cannot update this task/i.test(error.message) ||
      /owner or a developer/i.test(error.message) ||
      /only qa and admins/i.test(error.message);
    const conflict = /already hav(?:e|s) an active task/i.test(error.message);
    throw new ServiceError(
      error.message,
      forbidden ? 403 : conflict ? 409 : 400,
    );
  }
  throw error;
}

function revalidateTaskCaches(
  projectId: string,
  sprintId?: string | null,
  taskId?: string,
) {
  revalidateIssueCaches();
  revalidatePath("/board");
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath(`/projects/${projectId}/sprints`);
  revalidatePath("/sprints");
  revalidatePath("/progress");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  if (sprintId) revalidatePath(`/sprints/${sprintId}`);
  if (taskId) revalidatePath(`/tasks/${taskId}`);
}

function serializeTask<
  T extends {
    startDate: Date | null;
    endDate: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    developerEffort: number | null;
    qaEffort: number | null;
    effort?: number | null;
  },
>(task: T) {
  const effortMinutes =
    task.effort ?? task.developerEffort ?? task.qaEffort ?? null;
  const totalEffortMinutes =
    task.developerEffort != null || task.qaEffort != null
      ? (task.developerEffort ?? 0) + (task.qaEffort ?? 0)
      : (task.effort ?? null);
  const withDates = {
    ...task,
    startDate: formatCalendarDateString(task.startDate),
    endDate: formatCalendarDateString(task.endDate),
    completedAt: task.completedAt?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    effortMinutes,
    totalEffortMinutes,
    developerEffortHours:
      task.developerEffort != null
        ? effortMinutesToHours(task.developerEffort)
        : null,
    qaEffortHours:
      task.qaEffort != null ? effortMinutesToHours(task.qaEffort) : null,
  };
  if (
    "release" in withDates &&
    withDates.release &&
    typeof withDates.release === "object" &&
    "releaseDate" in withDates.release
  ) {
    const release = withDates.release as { releaseDate: Date };
    Object.assign(withDates, {
      release: {
        ...release,
        releaseDate: formatCalendarDateString(release.releaseDate),
      },
    });
  }
  if (
    "sprint" in withDates &&
    withDates.sprint &&
    typeof withDates.sprint === "object" &&
    "startDate" in withDates.sprint
  ) {
    const sprint = withDates.sprint as { startDate: Date; endDate: Date };
    return {
      ...withDates,
      sprint: {
        ...sprint,
        startDate: formatCalendarDateString(sprint.startDate),
        endDate: formatCalendarDateString(sprint.endDate),
      },
    };
  }
  return withDates;
}

async function workspaceTaskWhere(id?: string) {
  const workspace = await getCurrentWorkspace();
  return {
    ...(id ? { id } : {}),
    project: { workspaceId: workspace.id },
  };
}

async function getTaskRow(id: string) {
  const task = await prisma.task.findFirst({
    where: await workspaceTaskWhere(id),
    include: taskInclude,
  });
  if (!task) {
    throw new ServiceError("Task not found", 404);
  }
  return task;
}

function parseEffortHours(hours: number): number {
  try {
    return effortHoursToMinutes(hours);
  } catch (error) {
    throw new ServiceError(
      error instanceof Error ? error.message : "Invalid effort",
      400,
    );
  }
}

export async function findActiveTaskForItem(backlogItemId: string) {
  return prisma.task.findFirst({
    where: {
      backlogItemId,
      status: { in: [...ACTIVE_TASK_STATUSES] },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function findActiveTaskForActor(
  backlogItemId: string,
  ownerId: string,
  sprintId?: string,
) {
  return prisma.task.findFirst({
    where: {
      backlogItemId,
      ownerId,
      ...(sprintId ? { sprintId } : {}),
      status: { in: [...ACTIVE_TASK_STATUSES] },
    },
    orderBy: { createdAt: "desc" },
  });
}

async function allocateTaskCode(
  tx: Pick<typeof prisma, "sprint" | "project">,
  sprintId: string | null,
  projectId?: string,
): Promise<string> {
  if (!sprintId) {
    if (!projectId) {
      throw new Error("projectId is required to allocate a backlog task code");
    }
    const project = await tx.project.update({
      where: { id: projectId },
      data: { nextTaskSeq: { increment: 1 } },
      select: { nextTaskSeq: true },
    });
    return formatBacklogTaskCode(project.nextTaskSeq);
  }
  const sprint = await tx.sprint.update({
    where: { id: sprintId },
    data: { nextTaskSeq: { increment: 1 } },
    select: { number: true, nextTaskSeq: true },
  });
  return formatTaskCode(sprint.number, sprint.nextTaskSeq);
}

function parseTaskEffortMinutes(minutes: number): number {
  try {
    return parseReportingEffortMinutes(minutes);
  } catch (error) {
    throw new ServiceError(
      error instanceof Error ? error.message : "Invalid effort",
      400,
    );
  }
}

function effortFieldsForKind(kind: TaskKind, minutes: number) {
  return {
    effort: minutes,
    ...(kind === "QA" ? { qaEffort: minutes } : { developerEffort: minutes }),
  };
}

const testCaseSelect = {
  id: true,
  code: true,
  title: true,
  suite: true,
  feature: true,
  page: true,
  steps: true,
  expectedResult: true,
  actualResult: true,
  status: true,
  taskId: true,
  backlogItemId: true,
  issueId: true,
} as const;

function parseQaFailNoteFromActivity(summary: string): string | null {
  const marker = "Failed QA on ";
  if (!summary.startsWith(marker)) return null;
  const colon = summary.indexOf(": ");
  if (colon < 0) return null;
  const note = summary.slice(colon + 2).trim();
  return note.length > 0 ? note : null;
}

async function appendTaskWorkLog(
  tx: Pick<typeof prisma, "taskWorkLog">,
  input: {
    taskId: string;
    backlogItemId: string;
    sprintId: string | null;
    projectId: string;
    actorId: string;
    role: SessionUser["role"];
    action:
      | "DEV_HANDOFF"
      | "DEV_COMPLETE"
      | "QA_PASS"
      | "QA_FAIL"
      | "QA_RESEND_TO_DEV"
      | "LOG_EFFORT";
    effortMinutes: number;
    note?: string;
  },
) {
  const existingCount = await tx.taskWorkLog.count({
    where: { taskId: input.taskId },
  });
  return tx.taskWorkLog.create({
    data: {
      taskId: input.taskId,
      backlogItemId: input.backlogItemId,
      sprintId: input.sprintId,
      projectId: input.projectId,
      actorId: input.actorId,
      role: input.role,
      action: input.action,
      effortMinutes: input.effortMinutes,
      note: input.note?.trim() ?? "",
      round: nextWorkLogRound(existingCount),
    },
  });
}

export async function getTask(id: string) {
  const task = await getTaskRow(id);
  const [backlogItem, testCases, sourceTicket, latestQaFailActivity, workLogs] =
    await Promise.all([
      prisma.backlogItem.findFirst({
        where: { id: task.backlogItemId },
        select: backlogDetailSelect,
      }),
      prisma.testCase.findMany({
        where: {
          OR: [{ taskId: task.id }, { backlogItemId: task.backlogItemId }],
        },
        select: testCaseSelect,
        orderBy: [{ suite: "asc" }, { sortOrder: "asc" }, { code: "asc" }],
      }),
      prisma.ticket.findFirst({
        where: { backlogItemId: task.backlogItemId },
        select: taskSourceTicketSelect,
      }),
      task.status === "FAILED_QA"
        ? prisma.activityLog.findFirst({
            where: {
              targetType: "task",
              targetId: task.id,
              action: "task.qa_result",
            },
            orderBy: { createdAt: "desc" },
            select: { summary: true },
          })
        : Promise.resolve(null),
      prisma.taskWorkLog.findMany({
        where: {
          taskId: {
            in: [
              task.id,
              ...(task.sourceTaskId ? [task.sourceTaskId] : []),
            ],
          },
        },
        include: { actor: { select: userSelect } },
        orderBy: { createdAt: "asc" },
      }),
    ]);
  const latestQaFailNote =
    latestQaFailActivity?.summary != null
      ? parseQaFailNoteFromActivity(latestQaFailActivity.summary)
      : null;
  const serializedLogs = workLogs.map((row) => ({
    id: row.id,
    taskId: row.taskId,
    role: row.role,
    action: row.action,
    effortMinutes: row.effortMinutes,
    note: row.note,
    round: row.round,
    createdAt: row.createdAt.toISOString(),
    actor: row.actor,
  }));
  return {
    ...serializeTask(task),
    backlogItem: backlogItem ?? task.backlogItem,
    sourceTicket,
    latestQaFailNote,
    testCases,
    workLogs: serializedLogs,
    workLogSummary: summarizeWorkLogs(serializedLogs),
  };
}

export async function listTasks(filters: {
  projectId?: string;
  sprintId?: string;
  status?: string;
  kind?: "PBI" | "BUG";
  ownerId?: string;
}) {
  if (!filters.projectId && !filters.sprintId) {
    throw new ServiceError("project or sprint is required", 400);
  }
  const workspace = await getCurrentWorkspace();
  if (filters.status && !isTaskStatus(filters.status)) {
    throw new ServiceError("Invalid task status", 400);
  }
  const tasks = await prisma.task.findMany({
    where: {
      project: { workspaceId: workspace.id },
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
      ...(filters.sprintId ? { sprintId: filters.sprintId } : {}),
      ...(filters.status && isTaskStatus(filters.status)
        ? { status: filters.status }
        : {}),
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      ...(filters.kind ? { backlogItem: { kind: filters.kind } } : {}),
    },
    include: taskInclude,
    orderBy: [{ updatedAt: "desc" }],
    take: 500,
  });
  return { tasks: tasks.map(serializeTask) };
}

export async function getProjectBoard(
  projectId: string,
  filters: {
    sprintId?: string;
    kind?: "PBI" | "BUG";
    status?: string;
    ownerId?: string;
    q?: string;
  },
) {
  const project = await getProject(projectId);
  if (filters.status && !isTaskStatus(filters.status)) {
    throw new ServiceError("Invalid task status", 400);
  }
  const sprints = await prisma.sprint.findMany({
    where: { projectId: project.id },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      state: true,
      startDate: true,
      endDate: true,
    },
  });
  const requested = filters.sprintId
    ? sprints.find((row) => row.id === filters.sprintId)
    : (sprints.find((row) => row.state === "ACTIVE") ?? sprints[0]);
  if (filters.sprintId && !requested) {
    throw new ServiceError("Sprint not found", 404);
  }
  if (!requested) {
    return {
      project: {
        id: project.id,
        key: project.key,
        name: project.name,
        status: project.status,
      },
      sprint: null,
      sprints: [],
      tasks: [],
      unpulled: [],
      owners: [] as Array<{ id: string; name: string }>,
    };
  }

  const kindWhere = filters.kind ? { kind: filters.kind } : {};
  const [sprintTasks, items] = await Promise.all([
    prisma.task.findMany({
      where: {
        sprintId: requested.id,
        ...(filters.kind ? { backlogItem: { kind: filters.kind } } : {}),
      },
      include: taskInclude,
      orderBy: [{ updatedAt: "desc" }],
    }),
    prisma.backlogItem.findMany({
      where: { sprintId: requested.id, ...kindWhere },
      select: backlogSelect,
      orderBy: [{ rank: "asc" }, { code: "asc" }],
    }),
  ]);

  const ownerMap = new Map<string, string>();
  for (const task of sprintTasks) {
    if (task.owner && !ownerMap.has(task.owner.id)) {
      ownerMap.set(task.owner.id, task.owner.name);
    }
  }
  const owners = [...ownerMap.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );

  const activeByItem = new Set(
    sprintTasks
      .filter(
        (task) =>
          task.kind === "DEV" &&
          (ACTIVE_TASK_STATUSES as readonly string[]).includes(task.status),
      )
      .map((task) => task.backlogItemId),
  );
  const trimmedQ = filters.q?.trim().toLowerCase() ?? "";
  const unpulled = items
    .filter((item) => !activeByItem.has(item.id))
    .filter((item) => {
      if (!trimmedQ) return true;
      return (
        item.code.toLowerCase().includes(trimmedQ) ||
        item.title.toLowerCase().includes(trimmedQ)
      );
    });

  let tasks =
    filters.status && isTaskStatus(filters.status)
      ? sprintTasks.filter((task) => task.status === filters.status)
      : sprintTasks;
  if (filters.ownerId) {
    tasks = tasks.filter((task) => task.ownerId === filters.ownerId);
  }
  if (trimmedQ) {
    tasks = tasks.filter(
      (task) =>
        task.code.toLowerCase().includes(trimmedQ) ||
        task.title.toLowerCase().includes(trimmedQ) ||
        task.backlogItem.code.toLowerCase().includes(trimmedQ) ||
        task.backlogItem.title.toLowerCase().includes(trimmedQ),
    );
  }

  return {
    project: {
      id: project.id,
      key: project.key,
      name: project.name,
      status: project.status,
    },
    sprint: {
      ...requested,
      startDate: formatCalendarDateString(requested.startDate),
      endDate: formatCalendarDateString(requested.endDate),
    },
    sprints: sprints.map((row) => ({
      ...row,
      startDate: formatCalendarDateString(row.startDate),
      endDate: formatCalendarDateString(row.endDate),
    })),
    tasks: tasks.map(serializeTask),
    unpulled,
    owners,
  };
}

async function resolveValidOwnerIds(
  requestedIds: ReadonlyArray<string>,
): Promise<Set<string>> {
  const uniqueIds = [...new Set(requestedIds)];
  if (uniqueIds.length === 0) return new Set();
  const rows = await prisma.user.findMany({
    where: { id: { in: uniqueIds }, active: true },
    select: { id: true },
  });
  return new Set(rows.map((row) => row.id));
}

function resolveTaskStartAndStatus(
  kind: TaskKind,
  ownerId: string | null,
  input: TaskCreateInput,
): { startDate: Date; status: TaskStatus } {
  let startDate = bangkokTodayDate();
  if (input.startDate) {
    try {
      startDate = parseOptionalCalendarDate(input.startDate) ?? startDate;
    } catch {
      throw new ServiceError("Invalid calendar date; use YYYY-MM-DD", 400);
    }
  }
  const requestedStatus =
    input.status ?? (ownerId === null ? "TODO" : undefined);
  let status: TaskStatus;
  try {
    status = resolveCreateTaskStatus(kind, requestedStatus);
  } catch (error) {
    wrapPull(error);
  }
  if (status === "DONE" || status === "FAILED_QA") {
    throw new ServiceError(
      "New tasks cannot start in DONE or FAILED_QA",
      400,
    );
  }
  return { startDate, status };
}

export async function createBacklogTask(
  user: SessionUser,
  backlogItemId: string,
  input: TaskCreateInput = {},
) {
  if (!canCreateBacklogTask(user.role)) {
    throw new ServiceError(
      "Only QA, developers, PM, and admins can create tasks",
      403,
    );
  }
  const workspace = await getCurrentWorkspace();
  const item = await prisma.backlogItem.findFirst({
    where: { id: backlogItemId, project: { workspaceId: workspace.id } },
    include: {
      project: { select: { id: true, status: true } },
      sprint: { select: { id: true, state: true, name: true, number: true } },
    },
  });
  if (!item) {
    throw new ServiceError("Backlog item not found", 404);
  }
  assertProjectAcceptsWrites(item.project);

  const ownerId =
    input.ownerId === undefined ? user.id : input.ownerId;
  if (ownerId !== null && ownerId !== user.id) {
    const valid = await resolveValidOwnerIds([ownerId]);
    if (!valid.has(ownerId)) {
      throw new ServiceError("Assignee not found or inactive", 400);
    }
  }

  const bypassActorLimit =
    input.allowMultiple === true || ownerId === null || ownerId !== user.id;

  const actorTask = bypassActorLimit
    ? null
    : await findActiveTaskForActor(
        item.id,
        user.id,
        item.sprintId ?? undefined,
      );
  let decision: { action: "create" } | { action: "reopen"; taskId: string };
  try {
    if (bypassActorLimit) {
      assertCanCreateTaskBase({
        role: user.role,
        projectStatus: item.project.status,
        sprintState: item.sprint?.state ?? null,
      });
      decision = { action: "create" };
    } else {
      decision = assertCanCreateTask({
        role: user.role,
        projectStatus: item.project.status,
        itemSprintId: item.sprintId,
        sprintState: item.sprint?.state ?? null,
        actorTask: actorTask
          ? { id: actorTask.id, status: actorTask.status }
          : null,
      });
    }
  } catch (error) {
    wrapPull(error);
  }

  const kind: TaskKind =
    input.kind && isTaskKind(input.kind) && user.role === "ADMIN"
      ? input.kind
      : taskKindForRole(user.role);

  try {
    if (decision.action === "reopen") {
      const today = bangkokTodayDate();
      const reopenKind: TaskKind =
        actorTask?.kind === "QA" ||
        actorTask?.kind === "DEV" ||
        actorTask?.kind === "PM"
          ? actorTask.kind
          : kind;
      const task = await prisma.task.update({
        where: { id: decision.taskId },
        data: {
          status: defaultTaskStatus(reopenKind),
          ownerId: user.id,
          completedAt: null,
          endDate: null,
          startDate: today,
        },
        include: taskInclude,
      });
      await recordActivity({
        actorId: user.id,
        action: "task.pull",
        targetType: "task",
        targetId: task.id,
        summary: `Reopened ${task.code} after failed QA`,
      });
      revalidateTaskCaches(item.projectId, item.sprintId ?? undefined, task.id);
      revalidatePath(`/backlog/${item.id}`);
      return serializeTask(task);
    }

    const { startDate, status } = resolveTaskStartAndStatus(
      kind,
      ownerId,
      input,
    );
    const now = new Date();

    const task = await prisma.$transaction(async (tx) => {
      const code = await allocateTaskCode(tx, item.sprintId, item.projectId);
      return tx.task.create({
        data: {
          code,
          backlogItemId: item.id,
          sprintId: item.sprintId,
          projectId: item.projectId,
          ownerId,
          kind,
          title: input.title?.trim() || defaultTaskTitle(kind, user.role),
          description:
            input.description?.trim() || defaultTaskDetails(item),
          relatedLinks: input.relatedLinks ?? [],
          status,
          startDate,
          endDate: null,
          completedAt: completedAtForStatus(status, now),
        },
        include: taskInclude,
      });
    });
    await recordActivity({
      actorId: user.id,
      action: "task.pull",
      targetType: "task",
      targetId: task.id,
      summary: `Created ${task.code} for ${item.code}`,
    });
    revalidateTaskCaches(item.projectId, item.sprintId ?? undefined, task.id);
    revalidatePath(`/backlog/${item.id}`);
    return serializeTask(task);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ServiceError(
        "You already have an active task on this backlog item",
        409,
      );
    }
    throw error;
  }
}

export async function createBacklogTasks(
  user: SessionUser,
  backlogItemId: string,
  inputs: TaskCreateInput[],
) {
  if (inputs.length === 0) {
    throw new ServiceError("At least one task is required", 400);
  }
  if (!canCreateBacklogTask(user.role)) {
    throw new ServiceError(
      "Only QA, developers, PM, and admins can create tasks",
      403,
    );
  }
  const workspace = await getCurrentWorkspace();
  const item = await prisma.backlogItem.findFirst({
    where: { id: backlogItemId, project: { workspaceId: workspace.id } },
    include: {
      project: { select: { id: true, status: true } },
      sprint: { select: { id: true, state: true, name: true, number: true } },
    },
  });
  if (!item) {
    throw new ServiceError("Backlog item not found", 404);
  }
  assertProjectAcceptsWrites(item.project);
  try {
    assertCanCreateTaskBase({
      role: user.role,
      projectStatus: item.project.status,
      sprintState: item.sprint?.state ?? null,
    });
  } catch (error) {
    wrapPull(error);
  }

  const externalOwnerIds = inputs
    .map((input) => (input.ownerId === undefined ? user.id : input.ownerId))
    .filter((id): id is string => id !== null && id !== user.id);
  const validExternalOwners = await resolveValidOwnerIds(externalOwnerIds);
  for (const id of externalOwnerIds) {
    if (!validExternalOwners.has(id)) {
      throw new ServiceError("Assignee not found or inactive", 400);
    }
  }

  const prepared = inputs.map((input) => {
    const ownerId = input.ownerId === undefined ? user.id : input.ownerId;
    const kind: TaskKind =
      input.kind && isTaskKind(input.kind) && user.role === "ADMIN"
        ? input.kind
        : taskKindForRole(user.role);
    const { startDate, status } = resolveTaskStartAndStatus(
      kind,
      ownerId,
      input,
    );
    return {
      ownerId,
      kind,
      title: input.title?.trim() || defaultTaskTitle(kind, user.role),
      description: input.description?.trim() || defaultTaskDetails(item),
      relatedLinks: input.relatedLinks ?? [],
      status,
      startDate,
    };
  });

  const now = new Date();
  const created = await prisma.$transaction(async (tx) => {
    const rows = [];
    for (const draft of prepared) {
      const code = await allocateTaskCode(tx, item.sprintId, item.projectId);
      const task = await tx.task.create({
        data: {
          code,
          backlogItemId: item.id,
          sprintId: item.sprintId,
          projectId: item.projectId,
          ownerId: draft.ownerId,
          kind: draft.kind,
          title: draft.title,
          description: draft.description,
          relatedLinks: draft.relatedLinks,
          status: draft.status,
          startDate: draft.startDate,
          endDate: null,
          completedAt: completedAtForStatus(draft.status, now),
        },
        include: taskInclude,
      });
      rows.push(task);
    }
    return rows;
  });

  const first = created[0];
  await recordActivity({
    actorId: user.id,
    action: "task.pull",
    targetType: "task",
    targetId: first.id,
    summary:
      created.length === 1
        ? `Created ${first.code} for ${item.code}`
        : `Created ${created.length} tasks (${created.map((t) => t.code).join(", ")}) for ${item.code}`,
  });
  for (const task of created) {
    revalidateTaskCaches(item.projectId, item.sprintId ?? undefined, task.id);
  }
  revalidatePath(`/backlog/${item.id}`);
  return created.map(serializeTask);
}

export async function pullBacklogItem(
  user: SessionUser,
  backlogItemId: string,
) {
  if (!canPullBacklogItem(user.role)) {
    throw new ServiceError(
      "Only developers and admins can pull backlog items",
      403,
    );
  }
  return createBacklogTask(user, backlogItemId);
}

export async function updateTask(
  user: SessionUser,
  id: string,
  input: TaskUpdateInput,
) {
  const existing = await getTaskRow(id);
  const keys = Object.entries(input).filter(([, value]) => value !== undefined);
  if (keys.length === 0) {
    throw new ServiceError("Nothing to update", 400);
  }
  const hasNonOwnerUpdates = keys.some(([key]) => key !== "ownerId");
  if (hasNonOwnerUpdates) {
    try {
      assertCanUpdateTaskFields(user, existing.ownerId, existing.project.status);
    } catch (error) {
      wrapPull(error);
    }
  } else {
    assertProjectAcceptsWrites(existing.project);
  }

  let nextOwnerId = existing.ownerId;
  const requestedOwnerId = input.ownerId;
  const wantsOwnerChange = requestedOwnerId !== undefined;
  if (requestedOwnerId !== undefined) {
    if (requestedOwnerId === null) {
      if (!canReleaseTask(user.role, existing.ownerId, user.id)) {
        throw new ServiceError("You cannot release this task", 403);
      }
      nextOwnerId = null;
    } else {
      if (!canAssignTask(user.role, existing.ownerId, user.id)) {
        throw new ServiceError("You cannot assign this task", 403);
      }
      const valid = await resolveValidOwnerIds([requestedOwnerId]);
      if (!valid.has(requestedOwnerId)) {
        throw new ServiceError("Assignee not found or inactive", 400);
      }
      nextOwnerId = requestedOwnerId;
    }
  }

  let startDate = existing.startDate;
  let endDate = existing.endDate;
  const wantsDates =
    input.startDate !== undefined || input.endDate !== undefined;
  if (wantsDates) {
    try {
      if (input.startDate !== undefined) {
        startDate = parseOptionalCalendarDate(input.startDate) ?? null;
      }
      if (input.endDate !== undefined) {
        endDate = parseOptionalCalendarDate(input.endDate) ?? null;
      }
    } catch {
      throw new ServiceError("Invalid calendar date; use YYYY-MM-DD", 400);
    }
  }

  const task = await prisma.task.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.relatedLinks !== undefined
        ? { relatedLinks: input.relatedLinks }
        : {}),
      ...(wantsDates ? { startDate, endDate } : {}),
      ...(wantsOwnerChange ? { ownerId: nextOwnerId } : {}),
      ...(input.effortMinutes !== undefined
        ? effortFieldsForKind(
            existing.kind,
            parseTaskEffortMinutes(input.effortMinutes),
          )
        : {}),
      ...(input.developerEffortHours !== undefined
        ? {
            developerEffort: parseEffortHours(input.developerEffortHours),
            effort: parseEffortHours(input.developerEffortHours),
          }
        : {}),
    },
    include: taskInclude,
  });
  let summary = `Updated task for ${task.backlogItem.code}`;
  if (wantsOwnerChange && !hasNonOwnerUpdates) {
    summary =
      nextOwnerId === null
        ? `Released ${task.code}`
        : `Assigned ${task.code} to ${task.owner?.name ?? nextOwnerId}`;
  }
  await recordActivity({
    actorId: user.id,
    action: "task.update",
    targetType: "task",
    targetId: task.id,
    summary,
  });
  revalidateTaskCaches(existing.projectId, existing.sprintId, task.id);
  revalidatePath(`/backlog/${existing.backlogItemId}`);
  return serializeTask(task);
}

export async function deleteTask(user: SessionUser, id: string) {
  const existing = await getTaskRow(id);
  assertProjectAcceptsWrites(existing.project);
  if (!canDeleteTask(user.role, existing.ownerId, user.id)) {
    throw new ServiceError("You cannot delete this task", 403);
  }
  await prisma.task.delete({ where: { id } });
  await recordActivity({
    actorId: user.id,
    action: "task.delete",
    targetType: "task",
    targetId: id,
    summary: `Deleted task ${existing.code} for ${existing.backlogItem.code}`,
  });
  revalidateTaskCaches(existing.projectId, existing.sprintId, id);
  revalidatePath(`/backlog/${existing.backlogItemId}`);
  return {
    deleted: true,
    id,
    backlogItemId: existing.backlogItemId,
    sprintId: existing.sprintId,
  };
}

export async function changeTaskStatus(
  user: SessionUser,
  id: string,
  status: TaskStatus,
  input?: {
    effortMinutes?: number;
    developerEffortHours?: number;
    qaEffortMinutes?: number;
    qaEffortHours?: number;
    note?: string;
  },
) {
  const existing = await getTaskRow(id);
  try {
    assertCanChangeTaskStatus({
      role: user.role,
      ownerId: existing.ownerId,
      userId: user.id,
      from: existing.status,
      to: status,
      projectStatus: existing.project.status,
      sprintState: existing.sprint?.state ?? "",
    });
  } catch (error) {
    wrapPull(error);
  }

  let devEffortUpdate: number | undefined;
  if (status === "IN_QA" && existing.kind === "DEV") {
    const resolvedDevEffort =
      input?.effortMinutes != null
        ? parseTaskEffortMinutes(input.effortMinutes)
        : input?.developerEffortHours != null
          ? parseEffortHours(input.developerEffortHours)
          : existing.developerEffort;
    if (resolvedDevEffort == null) {
      throw new ServiceError(
        "Developer effort is required before handing off to QA",
        400,
      );
    }
    if (
      input?.effortMinutes != null ||
      input?.developerEffortHours != null
    ) {
      devEffortUpdate = resolvedDevEffort;
    }
  }

  let qaEffortUpdate: number | undefined;
  if (status === "DONE" || status === "FAILED_QA") {
    if (!canTestTask(user.role)) {
      throw new ServiceError("Only QA and admins can record a QA result", 403);
    }
    if (existing.kind === "QA") {
      const tcCount = await prisma.testCase.count({
        where: {
          OR: [{ taskId: existing.id }, { backlogItemId: existing.backlogItemId }],
        },
      });
      try {
        assertQaHasTestCases(existing.kind, tcCount);
      } catch (error) {
        wrapPull(error);
      }
    }
    const resolvedQaEffort =
      input?.qaEffortMinutes != null
        ? parseTaskEffortMinutes(input.qaEffortMinutes)
        : input?.qaEffortHours != null
          ? parseEffortHours(input.qaEffortHours)
          : input?.effortMinutes != null
            ? parseTaskEffortMinutes(input.effortMinutes)
            : existing.qaEffort;
    if (resolvedQaEffort == null) {
      throw new ServiceError(
        "QA effort is required to record QA result",
        400,
      );
    }
    if (
      input?.qaEffortMinutes != null ||
      input?.qaEffortHours != null ||
      input?.effortMinutes != null
    ) {
      qaEffortUpdate = resolvedQaEffort;
    }
  }

  const now = new Date();
  const today = bangkokTodayDate(now);
  const task = await prisma.task.update({
    where: { id },
    data: {
      status,
      completedAt: completedAtForStatus(status, now),
      ...(status === "DONE" ? { endDate: today } : {}),
      ...(devEffortUpdate !== undefined
        ? { developerEffort: devEffortUpdate, effort: devEffortUpdate }
        : {}),
      ...(qaEffortUpdate !== undefined
        ? { qaEffort: qaEffortUpdate, effort: qaEffortUpdate }
        : {}),
    },
    include: taskInclude,
  });

  if (status === "DONE" || status === "FAILED_QA") {
    const noteSuffix = input?.note?.trim() ? `: ${input.note.trim()}` : "";
    const notifyIds = new Set<string>();
    if (existing.ownerId && existing.ownerId !== user.id) {
      notifyIds.add(existing.ownerId);
    }
    if (status === "FAILED_QA") {
      if (existing.sourceTask?.ownerId && existing.sourceTask.ownerId !== user.id) {
        notifyIds.add(existing.sourceTask.ownerId);
      } else {
        const developerTasks = await prisma.task.findMany({
          where: {
            backlogItemId: existing.backlogItemId,
            kind: "DEV",
            ownerId: { not: null },
          },
          select: { ownerId: true },
        });
        for (const row of developerTasks) {
          if (row.ownerId && row.ownerId !== user.id) notifyIds.add(row.ownerId);
        }
      }
    }
    if (notifyIds.size > 0) {
      await notifyUsers([...notifyIds], {
        taskId: task.id,
        type: status === "DONE" ? "TASK_QA_PASSED" : "TASK_QA_FAILED",
        title: status === "DONE" ? "QA passed" : "QA failed",
        body:
          status === "DONE"
            ? `QA passed “${task.backlogItem.code}”${noteSuffix}`
            : `QA failed “${task.backlogItem.code}” — return to development${noteSuffix}`,
      });
    }
  }

  if (devEffortUpdate !== undefined) {
    await appendTaskWorkLog(prisma, {
      taskId: task.id,
      backlogItemId: existing.backlogItemId,
      sprintId: existing.sprintId,
      projectId: existing.projectId,
      actorId: user.id,
      role: user.role,
      action: "DEV_HANDOFF",
      effortMinutes: devEffortUpdate,
      note: input?.note,
    });
  } else if (qaEffortUpdate !== undefined) {
    await appendTaskWorkLog(prisma, {
      taskId: task.id,
      backlogItemId: existing.backlogItemId,
      sprintId: existing.sprintId,
      projectId: existing.projectId,
      actorId: user.id,
      role: user.role,
      action: status === "DONE" ? "QA_PASS" : "QA_FAIL",
      effortMinutes: qaEffortUpdate,
      note: input?.note,
    });
  }

  await recordActivity({
    actorId: user.id,
    action: "task.status",
    targetType: "task",
    targetId: task.id,
    summary: `Moved ${task.backlogItem.code} to ${status}`,
  });
  revalidateTaskCaches(existing.projectId, existing.sprintId, task.id);
  return serializeTask(task);
}

export async function handoffTaskToQa(
  user: SessionUser,
  id: string,
  input: { developerEffortHours?: number },
) {
  const existing = await getTaskRow(id);
  let nextStatus: TaskStatus;
  try {
    nextStatus = assertCanHandoffToQa({
      role: user.role,
      ownerId: existing.ownerId,
      userId: user.id,
      from: existing.status,
      projectStatus: existing.project.status,
      sprintState: existing.sprint?.state ?? "",
    });
  } catch (error) {
    wrapPull(error);
  }

  const developerEffort =
    input.developerEffortHours !== undefined
      ? parseEffortHours(input.developerEffortHours)
      : undefined;

  const task = await prisma.task.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(developerEffort !== undefined ? { developerEffort } : {}),
    },
    include: taskInclude,
  });
  await recordActivity({
    actorId: user.id,
    action: "task.qa_handoff",
    targetType: "task",
    targetId: task.id,
    summary: `Handed ${task.backlogItem.code} to QA`,
  });
  revalidateTaskCaches(existing.projectId, existing.sprintId, task.id);
  return serializeTask(task);
}

export async function recordTaskQaResult(
  user: SessionUser,
  id: string,
  input: {
    result: QaResult;
    qaEffortHours?: number;
    qaEffortMinutes?: number;
    note?: string;
  },
) {
  const existing = await getTaskRow(id);
  let nextStatus: TaskStatus;
  try {
    nextStatus = assertCanRecordQaResult({
      role: user.role,
      from: existing.status,
      result: input.result,
      projectStatus: existing.project.status,
      sprintState: existing.sprint?.state ?? "",
    });
  } catch (error) {
    wrapPull(error);
  }

  const qaEffort =
    input.qaEffortMinutes != null
      ? parseTaskEffortMinutes(input.qaEffortMinutes)
      : parseEffortHours(input.qaEffortHours!);
  if (existing.kind === "QA") {
    const tcCount = await prisma.testCase.count({
      where: {
        OR: [{ taskId: existing.id }, { backlogItemId: existing.backlogItemId }],
      },
    });
    try {
      assertQaHasTestCases(existing.kind, tcCount);
    } catch (error) {
      wrapPull(error);
    }
  }
  const now = new Date();
  const today = bangkokTodayDate(now);
  const task = await prisma.task.update({
    where: { id },
    data: {
      status: nextStatus,
      qaEffort,
      effort: qaEffort,
      ...(existing.ownerId == null ? { ownerId: user.id } : {}),
      endDate: input.result === "pass" ? today : existing.endDate,
      completedAt: completedAtForQaResult(input.result, now),
    },
    include: taskInclude,
  });

  const noteSuffix = input.note?.trim() ? `: ${input.note.trim()}` : "";
  const notifyIds = new Set<string>();
  if (existing.ownerId && existing.ownerId !== user.id) {
    notifyIds.add(existing.ownerId);
  }
  if (input.result === "fail") {
    if (existing.sourceTask?.ownerId && existing.sourceTask.ownerId !== user.id) {
      notifyIds.add(existing.sourceTask.ownerId);
    } else {
      const developerTasks = await prisma.task.findMany({
        where: {
          backlogItemId: existing.backlogItemId,
          kind: "DEV",
          ownerId: { not: null },
        },
        select: { ownerId: true },
      });
      for (const row of developerTasks) {
        if (row.ownerId && row.ownerId !== user.id) notifyIds.add(row.ownerId);
      }
    }
  }
  if (notifyIds.size > 0) {
    await notifyUsers([...notifyIds], {
      taskId: task.id,
      type: input.result === "pass" ? "TASK_QA_PASSED" : "TASK_QA_FAILED",
      title: input.result === "pass" ? "QA passed" : "QA failed",
      body:
        input.result === "pass"
          ? `QA passed “${task.backlogItem.code}”${noteSuffix}`
          : `QA failed “${task.backlogItem.code}” — return to development${noteSuffix}`,
    });
  }

  await appendTaskWorkLog(prisma, {
    taskId: task.id,
    backlogItemId: existing.backlogItemId,
    sprintId: existing.sprintId,
    projectId: existing.projectId,
    actorId: user.id,
    role: user.role,
    action: input.result === "pass" ? "QA_PASS" : "QA_FAIL",
    effortMinutes: qaEffort,
    note: input.note,
  });

  await recordActivity({
    actorId: user.id,
    action: "task.qa_result",
    targetType: "task",
    targetId: task.id,
    summary:
      input.result === "pass"
        ? `Passed QA on ${task.backlogItem.code} (${qaEffort} min)`
        : `Failed QA on ${task.backlogItem.code} (${qaEffort} min)${noteSuffix}`,
  });
  revalidateTaskCaches(existing.projectId, existing.sprintId, task.id);
  revalidatePath(`/backlog/${existing.backlogItemId}`);
  return serializeTask(task);
}
export async function completeDevTask(
  user: SessionUser,
  id: string,
  input: { effortMinutes: number },
) {
  const existing = await getTaskRow(id);
  try {
    assertCanUpdateTaskFields(user, existing.ownerId, existing.project.status);
  } catch (error) {
    wrapPull(error);
  }
  if (existing.kind === "QA") {
    throw new ServiceError("Record a QA result on a QA task", 400);
  }
  let nextStatus: TaskStatus;
  try {
    nextStatus = nextStatusAfterDevComplete(existing.status);
  } catch (error) {
    wrapPull(error);
  }
  if (existing.sprint?.state !== "ACTIVE") {
    throw new ServiceError(
      "Task can only change while the sprint is active",
      400,
    );
  }
  const effort = parseTaskEffortMinutes(input.effortMinutes);
  const task = await prisma.task.update({
    where: { id },
    data: {
      status: nextStatus,
      ...effortFieldsForKind("DEV", effort),
    },
    include: taskInclude,
  });
  await appendTaskWorkLog(prisma, {
    taskId: task.id,
    backlogItemId: existing.backlogItemId,
    sprintId: existing.sprintId,
    projectId: existing.projectId,
    actorId: user.id,
    role: user.role,
    action: "DEV_COMPLETE",
    effortMinutes: effort,
  });

  await recordActivity({
    actorId: user.id,
    action: "task.qa_handoff",
    targetType: "task",
    targetId: task.id,
    summary: `Completed ${task.code} and sent to QA (${effort} min)`,
  });
  revalidateTaskCaches(existing.projectId, existing.sprintId, task.id);
  revalidatePath(`/backlog/${existing.backlogItemId}`);
  return serializeTask(task);
}

/**
 * Hand a DEV/PM task to QA without requiring any TestCase:
 * - PBI → creates an unassigned QA task linked via `sourceTaskId`.
 * - BUG created by QA → creates a QA task assigned to the bug creator linked via `sourceTaskId`.
 */
export async function sendTaskToQa(
  user: SessionUser,
  id: string,
  input: { effortMinutes: number; note?: string; title?: string },
) {
  const existing = await getTaskRow(id);
  try {
    assertCanUpdateTaskFields(user, existing.ownerId, existing.project.status);
  } catch (error) {
    wrapPull(error);
  }
  if (existing.kind === "QA") {
    throw new ServiceError("QA tasks cannot be sent to QA again", 400);
  }
  if (existing.sprint?.state !== "ACTIVE") {
    throw new ServiceError(
      "Task can only change while the sprint is active",
      400,
    );
  }
  let nextDevStatus: TaskStatus;
  try {
    nextDevStatus = nextStatusAfterDevComplete(existing.status);
  } catch (error) {
    wrapPull(error);
  }
  const effort = parseTaskEffortMinutes(input.effortMinutes);
  const backlogMeta = await prisma.backlogItem.findFirst({
    where: { id: existing.backlogItemId },
    select: {
      id: true,
      code: true,
      title: true,
      kind: true,
      description: true,
      createdById: true,
      createdBy: { select: { id: true, name: true, role: true } },
    },
  });
  if (!backlogMeta) {
    throw new ServiceError("Backlog item not found", 404);
  }

  const isBugFromQa =
    backlogMeta.kind === "BUG" && backlogMeta.createdBy?.role === "QA";
  const qaOwnerId = isBugFromQa ? backlogMeta.createdById : null;
  const today = bangkokTodayDate();

  const result = await prisma.$transaction(async (tx) => {
    const updatedDev = await tx.task.update({
      where: { id: existing.id },
      data: {
        status: nextDevStatus,
        ...effortFieldsForKind("DEV", effort),
      },
      include: taskInclude,
    });
    const qaCode = await allocateTaskCode(
      tx,
      existing.sprintId,
      existing.projectId,
    );
    const defaultTitle = isBugFromQa
      ? `Retest ${backlogMeta.code} (${existing.code})`
      : `QA ${backlogMeta.code} (${existing.code})`;
    const qaTask = await tx.task.create({
      data: {
        code: qaCode,
        backlogItemId: existing.backlogItemId,
        sprintId: existing.sprintId,
        projectId: existing.projectId,
        ownerId: qaOwnerId,
        sourceTaskId: existing.id,
        kind: "QA",
        title: input.title?.trim() || defaultTitle,
        description: input.note?.trim() || existing.description || backlogMeta.description || backlogMeta.title,
        relatedLinks: existing.relatedLinks,
        status: "IN_QA",
        startDate: today,
        endDate: null,
        completedAt: null,
      },
      include: taskInclude,
    });
    return { updatedDev, qaTask };
  });

  if (qaOwnerId && qaOwnerId !== user.id) {
    await createNotification({
      userId: qaOwnerId,
      taskId: result.qaTask.id,
      type: "ISSUE_ASSIGNED",
      title: "Bug ready for retest",
      body: `${existing.code} on “${backlogMeta.code}” was sent back to you for QA`,
    });
  }

  await appendTaskWorkLog(prisma, {
    taskId: existing.id,
    backlogItemId: existing.backlogItemId,
    sprintId: existing.sprintId,
    projectId: existing.projectId,
    actorId: user.id,
    role: user.role,
    action: "DEV_HANDOFF",
    effortMinutes: effort,
    note: input.note,
  });

  await recordActivity({
    actorId: user.id,
    action: "task.qa_handoff",
    targetType: "task",
    targetId: existing.id,
    summary: isBugFromQa
      ? `Sent ${existing.code} back to bug owner ${backlogMeta.createdBy?.name ?? ""} as ${result.qaTask.code}`
      : `Created unassigned QA task ${result.qaTask.code} from ${existing.code}`,
  });

  revalidateTaskCaches(existing.projectId, existing.sprintId, existing.id);
  revalidatePath(`/tasks/${result.qaTask.id}`);
  revalidatePath(`/backlog/${existing.backlogItemId}`);

  return {
    task: serializeTask(result.updatedDev),
    qaTask: serializeTask(result.qaTask),
  };
}

/** Claim an unassigned QA task so it is owned by the current QA user. */
export async function claimTask(user: SessionUser, id: string) {
  const existing = await getTaskRow(id);
  assertProjectAcceptsWrites(existing.project);
  if (existing.ownerId !== null) {
    throw new ServiceError("This task is already assigned", 409);
  }
  if (!canClaimTask(user.role, existing.kind, existing.ownerId)) {
    throw new ServiceError("You cannot claim this task", 403);
  }
  const task = await prisma.task.update({
    where: { id: existing.id },
    data: { ownerId: user.id },
    include: taskInclude,
  });
  await recordActivity({
    actorId: user.id,
    action: "task.update",
    targetType: "task",
    targetId: task.id,
    summary: `Claimed ${task.code}`,
  });
  revalidateTaskCaches(existing.projectId, existing.sprintId, task.id);
  revalidatePath(`/backlog/${existing.backlogItemId}`);
  return serializeTask(task);
}

/**
 * QA fails a QA task (requiring at least one linked TestCase) and resends it
 * back to the exact paired developer task (`sourceTaskId`), leaving other devs untouched.
 */
export async function resendTaskToDeveloper(
  user: SessionUser,
  id: string,
  input: { qaEffortMinutes: number; note: string },
) {
  const existing = await getTaskRow(id);
  let nextQaStatus: TaskStatus;
  try {
    nextQaStatus = assertCanRecordQaResult({
      role: user.role,
      from: existing.status,
      result: "fail",
      projectStatus: existing.project.status,
      sprintState: existing.sprint?.state ?? "",
    });
  } catch (error) {
    wrapPull(error);
  }
  const tcCount = await prisma.testCase.count({
    where: {
      OR: [{ taskId: existing.id }, { backlogItemId: existing.backlogItemId }],
    },
  });
  try {
    assertQaHasTestCases(existing.kind, tcCount);
  } catch (error) {
    wrapPull(error);
  }
  const qaEffort = parseTaskEffortMinutes(input.qaEffortMinutes);
  const note = input.note.trim();
  if (!note) {
    throw new ServiceError("Add a note explaining what failed", 400);
  }

  const fallbackDev = existing.sourceTaskId
    ? null
    : await prisma.task.findFirst({
        where: {
          backlogItemId: existing.backlogItemId,
          kind: "DEV",
        },
        orderBy: { updatedAt: "desc" },
        select: { id: true, ownerId: true, code: true },
      });
  const targetDevTaskId = resolveDevTaskTargetId(
    existing.sourceTaskId,
    fallbackDev?.id,
  );

  const now = new Date();
  const { qaTask, devTask } = await prisma.$transaction(async (tx) => {
    const updatedQa = await tx.task.update({
      where: { id: existing.id },
      data: {
        status: nextQaStatus,
        qaEffort,
        effort: qaEffort,
        ...(existing.ownerId == null ? { ownerId: user.id } : {}),
        completedAt: completedAtForQaResult("fail", now),
      },
      include: taskInclude,
    });
    const reopenedDev = targetDevTaskId
      ? await tx.task.update({
          where: { id: targetDevTaskId },
          data: {
            status: "IN_PROGRESS",
            completedAt: null,
          },
          include: taskInclude,
        })
      : null;
    return { qaTask: updatedQa, devTask: reopenedDev };
  });

  if (devTask?.ownerId && devTask.ownerId !== user.id) {
    await createNotification({
      userId: devTask.ownerId,
      taskId: devTask.id,
      type: "TASK_QA_FAILED",
      title: "QA failed — sent back to you",
      body: `${existing.backlogItem.code} (${devTask.code}): ${note}`,
    });
  }

  await appendTaskWorkLog(prisma, {
    taskId: existing.id,
    backlogItemId: existing.backlogItemId,
    sprintId: existing.sprintId,
    projectId: existing.projectId,
    actorId: user.id,
    role: user.role,
    action: "QA_RESEND_TO_DEV",
    effortMinutes: qaEffort,
    note,
  });

  await recordActivity({
    actorId: user.id,
    action: "task.qa_result",
    targetType: "task",
    targetId: existing.id,
    summary: `Failed QA on ${existing.backlogItem.code} (${qaEffort} min): ${note}`,
  });

  revalidateTaskCaches(existing.projectId, existing.sprintId, existing.id);
  if (devTask) revalidatePath(`/tasks/${devTask.id}`);
  revalidatePath(`/backlog/${existing.backlogItemId}`);

  return {
    task: serializeTask(qaTask),
    devTask: devTask ? serializeTask(devTask) : null,
  };
}
