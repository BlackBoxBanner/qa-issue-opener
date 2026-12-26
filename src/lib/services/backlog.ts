import { recordActivity } from "@/lib/activity-log";
import { allocateIssueCode } from "@/lib/allocate-issue-code";
import {
  countPlannedTasks,
  sprintScopedTaskStatuses,
} from "@/lib/backlog-progress";
import { formatCalendarDateString } from "@/lib/bangkok-calendar";
import {
  BacklogRankError,
  idsInRankOrder,
  isOnMasterBacklog,
  moveIdRelative,
  moveIdToRank,
  nextAppendRank,
  rankPatches,
} from "@/lib/backlog-rank";
import { prisma } from "@/lib/db";
import {
  BUG_BACKLOG_FIELD_ERROR_MESSAGES,
  createBugBacklogFieldError,
} from "@/lib/create-issue-validation";
import { getIssueCreateSettings } from "@/lib/app-settings";
import { createNotification, notifyUsers } from "@/lib/notifications";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { parseReportingEffortMinutes } from "@/lib/ticket-workflow";
import {
  canAssignBug,
  canAssignSprintItems,
  canChangeBacklogStatus,
  canCreateBacklogItem,
  canEditBugFields,
  canEditPbiRequirements,
  canManageEpics,
  canReorderBacklog,
  type SessionUser,
} from "@/lib/permissions";
import {
  assignBacklogItems,
  unassignBacklogItems,
} from "@/lib/services/sprints";
import { ServiceError } from "@/lib/services/errors";
import {
  assertProjectAcceptsWrites,
  getProject,
} from "@/lib/services/projects";
import {
  effortHoursToMinutes,
  effortMinutesToHours,
} from "@/lib/ticket-workflow";
import {
  backlogListOrderBy,
  backlogListWhere,
  backlogSearchWhere,
  parseBacklogIdFilterParam,
  parseBacklogScopeFilterParam,
  parseBacklogSeverityFilterParam,
} from "@/lib/backlog-list-where";
import {
  compareBacklogItems,
  parseBacklogPlanningFilter,
  parseBacklogSort,
  type BacklogPlanningFilter,
  type BacklogSort,
} from "@/lib/backlog-views";
import {
  parseAssigneeFilterParam,
  parseStatusFilterParam,
} from "@/lib/issue-list-filters";
import { formatIssueStatusLabel } from "@/lib/types";
import { resolveBacklogItemId } from "@/lib/resolve-issue-id";
import { getCurrentWorkspace } from "@/lib/workspace";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import type {
  backlogItemCreateSchema,
  backlogItemUpdateSchema,
} from "@/lib/validators";

const PAGE_SIZE = 200;
const SEARCH_PAGE_SIZE = 50;

const userSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
} as const;

const epicSelect = {
  id: true,
  title: true,
  status: true,
} as const;

const backlogInclude = {
  createdBy: { select: userSelect },
  assignee: { select: userSelect },
  project: { select: { id: true, key: true, name: true, status: true } },
  epic: { select: epicSelect },
  ticket: { select: { id: true, title: true, status: true } },
  release: {
    select: { id: true, name: true, releaseDate: true, status: true },
  },
  sprintCompleted: {
    select: { id: true, name: true, number: true, state: true },
  },
} as const;

const backlogListInclude = {
  ...backlogInclude,
  sprint: { select: { id: true, name: true, number: true, state: true } },
  tasks: { select: { sprintId: true, status: true } },
} as const;

type BacklogCreateInput = z.infer<typeof backlogItemCreateSchema>;
type BacklogUpdateInput = z.infer<typeof backlogItemUpdateSchema>;

function revalidateBacklogCaches(projectId: string, itemId?: string) {
  revalidateIssueCaches();
  revalidatePath("/backlog");
  revalidatePath(`/projects/${projectId}/backlog`);
  if (itemId) revalidatePath(`/backlog/${itemId}`);
}

function parseEffortHours(hours: number): number {
  try {
    return effortHoursToMinutes(hours);
  } catch (error) {
    throw new ServiceError(
      error instanceof Error ? error.message : "Invalid effort estimate",
      400,
    );
  }
}

function serializeBacklogItem<
  T extends {
    createdAt: Date;
    updatedAt: Date;
    effortEstimate: number | null;
    reportingEffort?: number | null;
    release?: {
      id: string;
      name: string;
      releaseDate: Date;
      status: string;
    } | null;
  },
>(item: T) {
  const { release, ...rest } = item;
  return {
    ...rest,
    release: release
      ? {
          ...release,
          releaseDate: formatCalendarDateString(release.releaseDate),
        }
      : (release ?? null),
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    effortEstimateHours:
      item.effortEstimate != null
        ? effortMinutesToHours(item.effortEstimate)
        : null,
    reportingEffortHours:
      item.reportingEffort != null
        ? effortMinutesToHours(item.reportingEffort)
        : null,
  };
}

async function workspaceBacklogWhere(id?: string) {
  const workspace = await getCurrentWorkspace();
  return {
    ...(id ? { id } : {}),
    project: { workspaceId: workspace.id },
  };
}

async function getBacklogItemOrThrow(idOrCode: string) {
  const id = (await resolveBacklogItemId(idOrCode)) ?? idOrCode;
  const item = await prisma.backlogItem.findFirst({
    where: await workspaceBacklogWhere(id),
    include: backlogInclude,
  });
  if (!item) {
    throw new ServiceError("Backlog item not found", 404);
  }
  return item;
}

async function assertEpicInProject(epicId: string | null, projectId: string) {
  if (!epicId) return;
  const epic = await prisma.epic.findFirst({
    where: { id: epicId, projectId },
    select: { id: true },
  });
  if (!epic) {
    throw new ServiceError("Epic not found in this project", 400);
  }
}

export async function listProjectBacklog(
  projectId: string,
  filters: {
    kind?: "PBI" | "BUG";
    planning?: BacklogPlanningFilter | string;
    epicId?: string;
    release?: string;
    page?: number;
    status?: string;
    severity?: string;
    assignee?: string;
    scope?: string;
    q?: string;
    sort?: BacklogSort | string;
  },
) {
  const project = await getProject(projectId);
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * PAGE_SIZE;
  const statuses = parseStatusFilterParam(filters.status);
  const severities = parseBacklogSeverityFilterParam(filters.severity);
  const assigneeIds = parseAssigneeFilterParam(filters.assignee);
  const scopes = parseBacklogScopeFilterParam(filters.scope);
  const epicIds = parseBacklogIdFilterParam(filters.epicId);
  const releaseIds = parseBacklogIdFilterParam(filters.release);
  const planning = parseBacklogPlanningFilter(filters.planning);
  const sort = parseBacklogSort(filters.sort);

  const where = backlogListWhere({
    projectId: project.id,
    kind: filters.kind,
    planning,
    epicIds,
    releaseIds,
    statuses,
    severities,
    assigneeIds,
    scopes,
    q: filters.q,
  });

  const needsJsSort = sort === "severity" || sort === "points";
  const [pageIds, total, epics, releases, sprints, assignees] =
    await Promise.all([
      needsJsSort
        ? prisma.backlogItem
            .findMany({
              where,
              select: {
                id: true,
                rank: true,
                code: true,
                severity: true,
                storyPoints: true,
                createdAt: true,
                updatedAt: true,
              },
            })
            .then((rows) =>
              rows
                .sort((a, b) => compareBacklogItems(a, b, sort))
                .slice(skip, skip + PAGE_SIZE)
                .map((row) => row.id),
            )
        : Promise.resolve(null),
      prisma.backlogItem.count({ where }),
      prisma.epic.findMany({
        where: { projectId: project.id },
        orderBy: [{ status: "asc" }, { title: "asc" }],
        select: epicSelect,
      }),
      prisma.release.findMany({
        where: { projectId: project.id },
        orderBy: [{ releaseDate: "asc" }, { name: "asc" }],
        select: { id: true, name: true, releaseDate: true, status: true },
      }),
      prisma.sprint.findMany({
        where: { projectId: project.id },
        orderBy: [{ state: "asc" }, { number: "desc" }],
        select: { id: true, name: true, number: true, state: true },
      }),
      prisma.user.findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        select: userSelect,
      }),
    ]);

  const items = needsJsSort
    ? pageIds && pageIds.length > 0
      ? await prisma.backlogItem.findMany({
          where: { id: { in: pageIds } },
          include: backlogListInclude,
        })
      : []
    : await prisma.backlogItem.findMany({
        where,
        include: backlogListInclude,
        orderBy: backlogListOrderBy(sort),
        take: PAGE_SIZE,
        skip,
      });

  const serializedItems = items.map((item) => {
    const { tasks, ...rest } = item;
    return {
      ...serializeBacklogItem(rest),
      taskStatuses: sprintScopedTaskStatuses(
        item.sprintId,
        item.sprintCompletedId,
        tasks,
      ),
      taskCount: countPlannedTasks(tasks),
    };
  });

  if (needsJsSort && pageIds) {
    const orderIndex = new Map(pageIds.map((id, index) => [id, index]));
    serializedItems.sort(
      (a, b) =>
        (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  }

  return {
    project: {
      id: project.id,
      key: project.key,
      name: project.name,
      status: project.status,
    },
    items: serializedItems,
    epics,
    releases: releases.map((release) => ({
      ...release,
      releaseDate: formatCalendarDateString(release.releaseDate),
    })),
    sprints,
    assignees,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function searchWorkspaceBacklogItems(filters: {
  q?: string;
  page?: number;
}) {
  const workspace = await getCurrentWorkspace();
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * SEARCH_PAGE_SIZE;
  const where = backlogSearchWhere(workspace.id, filters.q);

  const [items, total] = await Promise.all([
    prisma.backlogItem.findMany({
      where,
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        issueId: true,
      },
      orderBy: { updatedAt: "desc" },
      take: SEARCH_PAGE_SIZE,
      skip,
    }),
    prisma.backlogItem.count({ where }),
  ]);

  return {
    items,
    page,
    pageSize: SEARCH_PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE)),
  };
}

export async function getBacklogItem(id: string) {
  const item = await getBacklogItemOrThrow(id);
  const [activity, tasks, sprint] = await Promise.all([
    prisma.activityLog.findMany({
      where: { targetType: "backlog_item", targetId: item.id },
      include: { actor: { select: userSelect } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.task.findMany({
      where: { backlogItemId: item.id },
      include: {
        owner: { select: userSelect },
        sourceTask: { select: { id: true, code: true, kind: true } },
        followUpTasks: {
          select: { id: true, code: true, kind: true, status: true },
          orderBy: { createdAt: "desc" },
        },
        sprint: { select: { id: true, name: true, number: true, state: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    }),
    item.sprintId
      ? prisma.sprint.findFirst({
          where: { id: item.sprintId },
          select: { id: true, name: true, number: true, state: true },
        })
      : Promise.resolve(null),
  ]);
  return {
    ...serializeBacklogItem(item),
    sprint,
    taskStatuses: sprintScopedTaskStatuses(
      item.sprintId,
      item.sprintCompletedId,
      tasks,
    ),
    taskCount: countPlannedTasks(tasks),
    tasks: tasks.map((task) => ({
      id: task.id,
      code: task.code,
      kind: task.kind,
      title: task.title,
      description: task.description,
      relatedLinks: task.relatedLinks,
      status: task.status,
      startDate: formatCalendarDateString(task.startDate),
      endDate: formatCalendarDateString(task.endDate),
      completedAt: task.completedAt?.toISOString() ?? null,
      effortMinutes: task.effort ?? task.developerEffort ?? task.qaEffort,
      createdAt: task.createdAt.toISOString(),
      owner: task.owner,
      sourceTask: task.sourceTask,
      followUpTasks: task.followUpTasks,
      sprint: task.sprint,
    })),
    activity: activity.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

export async function createBacklogItem(
  user: SessionUser,
  projectId: string,
  input: BacklogCreateInput,
) {
  if (!canCreateBacklogItem(user.role, input.kind)) {
    throw new ServiceError(
      input.kind === "PBI"
        ? "Only PM and admin can create PBI backlog items"
        : "You cannot create this backlog item",
      403,
    );
  }
  const project = await getProject(projectId);
  assertProjectAcceptsWrites(project);
  await assertEpicInProject(input.epicId ?? null, project.id);

  let reportingEffort: number | null = null;
  if (input.kind === "BUG") {
    const { requireMedia } = await getIssueCreateSettings();
    const requireReportingEffort = user.role === "QA";
    const fieldError = createBugBacklogFieldError({
      scope: input.scope ?? "",
      description: input.description ?? "",
      reproductionSteps: input.reproductionSteps ?? "",
      expectedResult: input.expectedResult ?? "",
      actualResult: input.actualResult ?? "",
      severity: input.severity,
      mediaCount: input.mediaUrls?.length ?? 0,
      requireMedia,
      reportingEffortMinutes: input.reportingEffortMinutes,
      requireReportingEffort,
    });
    if (fieldError) {
      throw new ServiceError(BUG_BACKLOG_FIELD_ERROR_MESSAGES[fieldError], 400);
    }
    if (input.reportingEffortMinutes != null) {
      try {
        reportingEffort = parseReportingEffortMinutes(
          input.reportingEffortMinutes,
        );
      } catch (error) {
        throw new ServiceError(
          error instanceof Error ? error.message : "Invalid reporting effort",
          400,
        );
      }
    }
  }

  let effortEstimate: number | null | undefined;
  if (input.effortEstimateHours != null) {
    effortEstimate = parseEffortHours(input.effortEstimateHours);
  }

  const item = await prisma.$transaction(async (tx) => {
    const { seq, code } = await allocateIssueCode(tx);
    const maxRank = await tx.backlogItem.aggregate({
      where: { projectId: project.id },
      _max: { rank: true },
    });
    const created = await tx.backlogItem.create({
      data: {
        projectId: project.id,
        kind: input.kind,
        code,
        seq,
        title: input.title,
        description: input.description ?? "",
        rank: nextAppendRank(maxRank._max.rank),
        createdById: user.id,
        epicId: input.epicId ?? null,
        severity: input.severity ?? null,
        ...(input.kind === "PBI"
          ? {
              userStory: input.userStory ?? "",
              functionalRequirements: input.functionalRequirements ?? "",
              acceptanceCriteria: input.acceptanceCriteria ?? "",
              nonFunctionalRequirements: input.nonFunctionalRequirements ?? "",
              outOfScope: input.outOfScope ?? "",
              storyPoints: input.storyPoints ?? null,
              effortEstimate: effortEstimate ?? null,
              scope: input.scope ?? null,
              mediaUrls: input.mediaUrls ?? [],
            }
          : {
              reproductionSteps: input.reproductionSteps ?? "",
              expectedResult: input.expectedResult ?? "",
              actualResult: input.actualResult ?? "",
              findings: input.findings ?? "",
              scope: input.scope ?? "OTHER",
              mediaUrls: input.mediaUrls ?? [],
              reportingEffort,
            }),
      },
      include: backlogInclude,
    });

    if (
      input.kind === "PBI" &&
      input.linkedRequirementIds &&
      input.linkedRequirementIds.length > 0
    ) {
      await tx.functionalRequirement.updateMany({
        where: {
          id: { in: input.linkedRequirementIds },
          projectId: project.id,
        },
        data: { backlogItemId: created.id },
      });
    }

    return created;
  });

  await recordActivity({
    actorId: user.id,
    action: "backlog_item.create",
    targetType: "backlog_item",
    targetId: item.id,
    summary:
      item.kind === "BUG" && item.reportingEffort != null
        ? `Created ${item.kind} ${item.code} “${item.title}” (${item.reportingEffort} min reporting)`
        : `Created ${item.kind} ${item.code} “${item.title}”`,
  });
  revalidateBacklogCaches(project.id, item.id);
  return serializeBacklogItem(item);
}

function definedKeys(input: object): string[] {
  return Object.entries(input)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key);
}

export async function updateBacklogItem(
  user: SessionUser,
  id: string,
  input: BacklogUpdateInput,
) {
  const existing = await getBacklogItemOrThrow(id);
  assertProjectAcceptsWrites(existing.project);
  const keys = definedKeys(input);
  if (keys.length === 0) {
    throw new ServiceError("Nothing to update", 400);
  }

  const wantsReorder =
    input.rank !== undefined ||
    input.beforeId !== undefined ||
    input.afterId !== undefined;
  const wantsPbi =
    input.userStory !== undefined ||
    input.functionalRequirements !== undefined ||
    input.acceptanceCriteria !== undefined ||
    input.nonFunctionalRequirements !== undefined ||
    input.outOfScope !== undefined ||
    input.storyPoints !== undefined ||
    input.effortEstimateHours !== undefined;
  const wantsBug =
    input.reproductionSteps !== undefined ||
    input.expectedResult !== undefined ||
    input.actualResult !== undefined ||
    input.findings !== undefined;
  const wantsEpic = input.epicId !== undefined;
  const wantsStatus = input.status !== undefined;
  const wantsAssignee = input.assigneeId !== undefined;
  const wantsSprint = input.sprintId !== undefined;
  const wantsCommon =
    input.title !== undefined ||
    input.description !== undefined ||
    input.severity !== undefined ||
    input.scope !== undefined ||
    input.mediaUrls !== undefined;

  if (wantsPbi) {
    if (existing.kind !== "PBI") {
      throw new ServiceError("PBI fields only apply to PBI items", 400);
    }
    if (!canEditPbiRequirements(user.role)) {
      throw new ServiceError(
        "Only PM and admin can edit PBI requirements",
        403,
      );
    }
  }
  if (wantsBug) {
    if (existing.kind !== "BUG") {
      throw new ServiceError("BUG fields only apply to BUG items", 400);
    }
    if (!canEditBugFields(user.role)) {
      throw new ServiceError("You cannot edit BUG fields", 403);
    }
  }
  if (
    existing.kind === "BUG" &&
    input.mediaUrls !== undefined &&
    input.mediaUrls.length === 0
  ) {
    const { requireMedia } = await getIssueCreateSettings();
    if (requireMedia) {
      throw new ServiceError("At least one media URL is required", 400);
    }
  }
  if (wantsCommon) {
    const allowed =
      existing.kind === "PBI"
        ? canEditPbiRequirements(user.role)
        : canEditBugFields(user.role);
    if (!allowed) {
      throw new ServiceError("You cannot edit this backlog item", 403);
    }
  }
  if (wantsEpic && !canManageEpics(user.role)) {
    throw new ServiceError("Only PM and admin can assign epics", 403);
  }
  if (wantsReorder && !canReorderBacklog(user.role)) {
    throw new ServiceError("Only PM and admin can reorder the backlog", 403);
  }
  if (wantsSprint && !canAssignSprintItems(user.role)) {
    throw new ServiceError(
      "Only QA, developers, PM, and admin can pick sprint items",
      403,
    );
  }
  if (wantsStatus) {
    if (!canChangeBacklogStatus(user.role)) {
      throw new ServiceError(
        "Only PM, QA, developer, and admin can change backlog status",
        403,
      );
    }
  }
  if (wantsAssignee) {
    if (existing.kind !== "BUG") {
      throw new ServiceError("Assignee workflow applies to BUG items", 400);
    }
    if (!canAssignBug(user.role)) {
      throw new ServiceError("You cannot assign this BUG", 403);
    }
    if (input.assigneeId !== null) {
      const assignee = await prisma.user.findFirst({
        where: { id: input.assigneeId, active: true },
        select: { id: true },
      });
      if (!assignee) {
        throw new ServiceError("Selected user is not active", 400);
      }
    }
  }

  if (wantsEpic) {
    await assertEpicInProject(input.epicId ?? null, existing.projectId);
  }

  let effortEstimate: number | null | undefined;
  if (input.effortEstimateHours === null) {
    effortEstimate = null;
  } else if (input.effortEstimateHours !== undefined) {
    effortEstimate = parseEffortHours(input.effortEstimateHours);
  }

  const data = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined
      ? { description: input.description }
      : {}),
    ...(input.severity !== undefined ? { severity: input.severity } : {}),
    ...(input.epicId !== undefined ? { epicId: input.epicId } : {}),
    ...(input.userStory !== undefined ? { userStory: input.userStory } : {}),
    ...(input.functionalRequirements !== undefined
      ? { functionalRequirements: input.functionalRequirements }
      : {}),
    ...(input.acceptanceCriteria !== undefined
      ? { acceptanceCriteria: input.acceptanceCriteria }
      : {}),
    ...(input.nonFunctionalRequirements !== undefined
      ? { nonFunctionalRequirements: input.nonFunctionalRequirements }
      : {}),
    ...(input.outOfScope !== undefined ? { outOfScope: input.outOfScope } : {}),
    ...(input.storyPoints !== undefined
      ? { storyPoints: input.storyPoints }
      : {}),
    ...(effortEstimate !== undefined ? { effortEstimate } : {}),
    ...(input.reproductionSteps !== undefined
      ? { reproductionSteps: input.reproductionSteps }
      : {}),
    ...(input.expectedResult !== undefined
      ? { expectedResult: input.expectedResult }
      : {}),
    ...(input.actualResult !== undefined
      ? { actualResult: input.actualResult }
      : {}),
    ...(input.findings !== undefined ? { findings: input.findings } : {}),
    ...(input.scope !== undefined ? { scope: input.scope } : {}),
    ...(input.mediaUrls !== undefined ? { mediaUrls: input.mediaUrls } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
  };

  const contentKeys = Object.keys(data);
  const updated =
    contentKeys.length > 0
      ? await prisma.backlogItem.update({
          where: { id },
          data,
          include: backlogInclude,
        })
      : existing;

  if (wantsReorder) {
    if (!isOnMasterBacklog(existing)) {
      throw new ServiceError(
        "Only master backlog items (unplanned) can be reordered",
        400,
      );
    }
    const master = await prisma.backlogItem.findMany({
      where: { projectId: existing.projectId, sprintId: null },
      select: { id: true, rank: true },
    });
    const orderedIds = idsInRankOrder(master);
    let nextOrder: string[];
    try {
      if (input.beforeId) {
        nextOrder = moveIdRelative(orderedIds, id, "before", input.beforeId);
      } else if (input.afterId) {
        nextOrder = moveIdRelative(orderedIds, id, "after", input.afterId);
      } else {
        nextOrder = moveIdToRank(orderedIds, id, input.rank ?? 1);
      }
    } catch (error) {
      if (error instanceof BacklogRankError) {
        throw new ServiceError(error.message, 400);
      }
      throw error;
    }
    const patches = rankPatches(master, nextOrder);
    if (patches.length > 0) {
      await prisma.$transaction(
        patches.map((patch) =>
          prisma.backlogItem.update({
            where: { id: patch.id },
            data: { rank: patch.rank },
          }),
        ),
      );
    }
    await recordActivity({
      actorId: user.id,
      action: "backlog_item.reorder",
      targetType: "backlog_item",
      targetId: id,
      summary: `Reordered ${existing.kind} ${existing.code}`,
    });
  }

  if (contentKeys.length > 0) {
    await recordActivity({
      actorId: user.id,
      action: "backlog_item.update",
      targetType: "backlog_item",
      targetId: id,
      summary: `Updated ${existing.kind} ${existing.code}: ${contentKeys.join(", ")}`,
    });
  }

  if (
    wantsAssignee &&
    input.assigneeId &&
    input.assigneeId !== existing.assigneeId &&
    input.assigneeId !== user.id
  ) {
    await createNotification({
      userId: input.assigneeId,
      backlogItemId: id,
      type: "ISSUE_ASSIGNED",
      title: "Issue assigned to you",
      body: `You were assigned “${updated.title}”`,
    });
  }

  if (wantsStatus && input.status && input.status !== existing.status) {
    const statusLabelText = formatIssueStatusLabel(input.status);
    const recipients = new Set<string>();
    if (existing.createdById !== user.id) recipients.add(existing.createdById);
    const currentAssigneeId = updated.assigneeId;
    if (currentAssigneeId && currentAssigneeId !== user.id) {
      recipients.add(currentAssigneeId);
    }
    const statusTitle =
      input.status === "REOPENED"
        ? "Issue re-opened"
        : input.status === "CLOSED"
          ? "Issue cancelled"
          : input.status === "IN_PROGRESS"
            ? "Issue in progress"
            : input.status === "SENT_BACK_TO_QA"
              ? "Sent back to QA"
              : "Issue status updated";
    if (recipients.size > 0) {
      await notifyUsers([...recipients], {
        backlogItemId: id,
        type:
          input.status === "REOPENED"
            ? "ISSUE_REOPENED"
            : "ISSUE_STATUS_CHANGED",
        title: statusTitle,
        body: `“${updated.title}” is now ${statusLabelText}`,
      });
    }
  }

  if (wantsSprint) {
    if (input.sprintId) {
      await assignBacklogItems(user, input.sprintId, [id]);
    } else if (existing.sprintId) {
      await unassignBacklogItems(user, existing.sprintId, [id]);
    }
  }

  revalidateBacklogCaches(existing.projectId, id);
  return serializeBacklogItem(
    wantsReorder || wantsSprint ? await getBacklogItemOrThrow(id) : updated,
  );
}

export async function listProjectEpics(projectId: string) {
  const project = await getProject(projectId);
  const epics = await prisma.epic.findMany({
    where: { projectId: project.id },
    orderBy: [{ status: "asc" }, { title: "asc" }],
    include: { _count: { select: { backlogItems: true } } },
  });
  return {
    project: {
      id: project.id,
      key: project.key,
      name: project.name,
    },
    epics: epics.map((epic) => ({
      id: epic.id,
      title: epic.title,
      status: epic.status,
      itemCount: epic._count.backlogItems,
      createdAt: epic.createdAt.toISOString(),
      updatedAt: epic.updatedAt.toISOString(),
    })),
  };
}

export async function createEpic(
  user: SessionUser,
  projectId: string,
  input: { title: string; status?: "OPEN" | "CLOSED" },
) {
  if (!canManageEpics(user.role)) {
    throw new ServiceError("Only PM and admin can manage epics", 403);
  }
  const project = await getProject(projectId);
  assertProjectAcceptsWrites(project);
  const epic = await prisma.epic.create({
    data: {
      projectId: project.id,
      title: input.title,
      status: input.status ?? "OPEN",
    },
  });
  await recordActivity({
    actorId: user.id,
    action: "epic.create",
    targetType: "epic",
    targetId: epic.id,
    summary: `Created epic “${epic.title}”`,
  });
  revalidateBacklogCaches(project.id);
  return {
    ...epic,
    createdAt: epic.createdAt.toISOString(),
    updatedAt: epic.updatedAt.toISOString(),
  };
}

export async function updateEpic(
  user: SessionUser,
  id: string,
  input: { title?: string; status?: "OPEN" | "CLOSED" },
) {
  if (!canManageEpics(user.role)) {
    throw new ServiceError("Only PM and admin can manage epics", 403);
  }
  const workspace = await getCurrentWorkspace();
  const existing = await prisma.epic.findFirst({
    where: { id, project: { workspaceId: workspace.id } },
    include: { project: { select: { status: true } } },
  });
  if (!existing) {
    throw new ServiceError("Epic not found", 404);
  }
  assertProjectAcceptsWrites(existing.project);
  if (input.title === undefined && input.status === undefined) {
    throw new ServiceError("Nothing to update", 400);
  }
  const epic = await prisma.epic.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
  await recordActivity({
    actorId: user.id,
    action: "epic.update",
    targetType: "epic",
    targetId: epic.id,
    summary: `Updated epic “${epic.title}”`,
  });
  revalidateBacklogCaches(existing.projectId);
  return {
    ...epic,
    createdAt: epic.createdAt.toISOString(),
    updatedAt: epic.updatedAt.toISOString(),
  };
}
