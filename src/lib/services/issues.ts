import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { buildIssueListWhere } from "@/lib/issue-list-where";
import { notifyRole, notifyUsers, createNotification } from "@/lib/notifications";
import {
  canAcceptIssue,
  canChat,
  canCreateIssue,
  canTransitionTo,
  statusOptionsFor,
  type SessionUser,
} from "@/lib/permissions";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { serializeIssueDetail } from "@/lib/serialize-issue";
import { getSettingBool, getSettingValue } from "@/lib/settings";
import { formatIssueStatusLabel, type AppIssueStatus } from "@/lib/types";
import type { z } from "zod";
import {
  issueCreateSchema,
  issueStatusSchema,
  messageSchema,
} from "@/lib/validators";
import { ServiceError } from "@/lib/services/errors";
import { recomputeFeatureRequestStatus } from "@/lib/services/feature-requests";

const PAGE_SIZE = 50;
const INITIAL_MESSAGE_LIMIT = 50;
const STATUS_HISTORY_LIMIT = 20;

type IssueCreateInput = z.infer<typeof issueCreateSchema>;
type IssueStatusInput = z.infer<typeof issueStatusSchema>;
type MessageInput = z.infer<typeof messageSchema>;

export async function listIssues(
  user: SessionUser,
  filters: {
    scope?: string;
    status?: string;
    area?: string;
    page?: number;
  },
) {
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * PAGE_SIZE;

  const where = buildIssueListWhere({
    role: user.role,
    userId: user.id,
    scope: filters.scope,
    status: filters.status,
    area: filters.area,
  });

  const [issues, total] = await Promise.all([
    prisma.issue.findMany({
      where,
      select: {
        id: true,
        title: true,
        description: true,
        scope: true,
        severity: true,
        status: true,
        updatedAt: true,
        createdAt: true,
        createdBy: {
          select: { id: true, name: true, username: true, role: true },
        },
        assignee: {
          select: { id: true, name: true, username: true, role: true },
        },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: PAGE_SIZE,
      skip,
    }),
    prisma.issue.count({ where }),
  ]);

  return {
    issues: issues.map((issue) => ({
      ...issue,
      createdAt: issue.createdAt.toISOString(),
      updatedAt: issue.updatedAt.toISOString(),
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getIssueDetail(issueId: string) {
  const [issue, messageTotal, recentMessages, statusHistory] = await Promise.all([
    prisma.issue.findUnique({
      where: { id: issueId },
      include: {
        createdBy: {
          select: { id: true, name: true, username: true, role: true },
        },
        assignee: {
          select: { id: true, name: true, username: true, role: true },
        },
        featureRequest: {
          select: { id: true, title: true, status: true },
        },
      },
    }),
    prisma.message.count({ where: { issueId } }),
    prisma.message.findMany({
      where: { issueId },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: "desc" },
      take: INITIAL_MESSAGE_LIMIT,
    }),
    prisma.issueStatusHistory.findMany({
      where: { issueId },
      include: { changedBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: STATUS_HISTORY_LIMIT,
    }),
  ]);

  if (!issue) {
    throw new ServiceError("Not found", 404);
  }

  const messages = [...recentMessages].reverse();
  const history = [...statusHistory].reverse();

  return serializeIssueDetail(
    {
      ...issue,
      statusHistory: history,
      messages,
    },
    messageTotal > messages.length,
  );
}

export async function createIssue(user: SessionUser, input: IssueCreateInput) {
  if (!canCreateIssue(user.role)) {
    throw new ServiceError("Only QA can create issues", 403);
  }

  const requireMedia = await getSettingBool("require_media_url", false);
  if (requireMedia && input.mediaUrls.length === 0) {
    const hint = await getSettingValue(
      "default_media_hint",
      "A media URL is required",
    );
    throw new ServiceError(
      `At least one media URL is required. ${hint}`,
      400,
    );
  }

  const featureRequestId = input.featureRequestId ?? null;
  if (featureRequestId) {
    const fr = await prisma.featureRequest.findUnique({
      where: { id: featureRequestId },
      select: { id: true, status: true },
    });
    if (!fr) {
      throw new ServiceError("Feature request not found", 400);
    }
    if (fr.status === "CANCELLED") {
      throw new ServiceError("Cannot link to a cancelled feature request", 400);
    }
  }

  const issue = await prisma.issue.create({
    data: {
      title: input.title,
      description: "",
      reproductionSteps: input.reproductionSteps,
      expectedResult: input.expectedResult,
      actualResult: input.actualResult,
      mediaUrls: input.mediaUrls,
      scope: input.scope,
      createdById: user.id,
      featureRequestId,
      statusHistory: {
        create: {
          toStatus: "OPEN",
          changedById: user.id,
          note: "Issue created",
        },
      },
    },
    include: {
      createdBy: { select: { id: true, name: true, username: true } },
    },
  });

  await notifyRole(
    "DEVELOPER",
    {
      issueId: issue.id,
      type: "ISSUE_CREATED",
      title: "New issue opened",
      body: `${user.name} created “${issue.title}”`,
    },
    user.id,
  );

  if (featureRequestId) {
    const fr = await prisma.featureRequest.findUnique({
      where: { id: featureRequestId },
      select: { createdById: true, title: true },
    });
    if (fr && fr.createdById !== user.id) {
      await createNotification({
        userId: fr.createdById,
        issueId: issue.id,
        featureRequestId,
        type: "ISSUE_CREATED",
        title: "Bug linked to your feature request",
        body: `${user.name} opened “${issue.title}” on “${fr.title}”`,
      });
    }
    await recomputeFeatureRequestStatus(featureRequestId);
  }

  await recordActivity({
    actorId: user.id,
    action: "issue.create",
    targetType: "issue",
    targetId: issue.id,
    summary: `Created issue “${issue.title}”`,
  });

  revalidateIssueCaches();
  return issue;
}

export async function changeIssueStatus(
  user: SessionUser,
  issueId: string,
  input: IssueStatusInput,
) {
  const issue = await prisma.issue.findUnique({ where: { id: issueId } });
  if (!issue) {
    throw new ServiceError("Not found", 404);
  }

  const nextStatus = input.status as AppIssueStatus;
  const allowed = statusOptionsFor(
    user.role,
    issue.status,
    issue.createdById,
    user.id,
  );

  if (
    !canTransitionTo(
      user.role,
      issue.status,
      nextStatus,
      issue.createdById,
      user.id,
    )
  ) {
    throw new ServiceError(
      allowed.length === 0
        ? "You cannot change status on this issue"
        : `Cannot move from ${formatIssueStatusLabel(issue.status)} to ${formatIssueStatusLabel(nextStatus)}. Allowed: ${allowed.map(formatIssueStatusLabel).join(", ")}`,
      400,
    );
  }

  const isReopen = nextStatus === "REOPENED";
  const isCancel = nextStatus === "CLOSED";
  const isBacklog = nextStatus === "OPEN";
  const isStartWork =
    nextStatus === "IN_PROGRESS" &&
    (issue.status === "OPEN" || issue.status === "REOPENED");

  if (isStartWork && !canAcceptIssue(user.role)) {
    throw new ServiceError("Cannot start work", 403);
  }

  const autoAssign = await getSettingBool("auto_assign_on_ack", true);
  const assigneeId =
    input.assigneeId !== undefined
      ? input.assigneeId
      : isStartWork && !issue.assigneeId && autoAssign
        ? user.id
        : issue.assigneeId;

  const clearAck = isBacklog || isReopen || isCancel;
  const setAck = isStartWork && !issue.acknowledgedAt;

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.issue.update({
      where: { id: issueId },
      data: {
        status: nextStatus,
        assigneeId,
        ...(setAck ? { acknowledgedAt: new Date() } : {}),
        ...(clearAck && !setAck ? { acknowledgedAt: null } : {}),
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
      },
    });

    await tx.issueStatusHistory.create({
      data: {
        issueId,
        fromStatus: issue.status,
        toStatus: nextStatus,
        changedById: user.id,
        note: input.note,
      },
    });

    return result;
  });

  const recipients = [issue.createdById, issue.assigneeId, assigneeId].filter(
    (v): v is string => Boolean(v) && v !== user.id,
  );

  await notifyUsers(recipients, {
    issueId,
    type: isReopen
      ? "ISSUE_REOPENED"
      : isStartWork
        ? "ISSUE_ACKNOWLEDGED"
        : "ISSUE_STATUS_CHANGED",
    title: isReopen
      ? "Issue re-opened"
      : isCancel
        ? "Issue cancelled"
        : isStartWork
          ? "Issue in progress"
          : "Issue status updated",
    body: `“${issue.title}” is now ${formatIssueStatusLabel(nextStatus)}`,
  });

  if (assigneeId && assigneeId !== issue.assigneeId && assigneeId !== user.id) {
    await createNotification({
      userId: assigneeId,
      issueId,
      type: "ISSUE_ASSIGNED",
      title: "Issue assigned to you",
      body: `You were assigned “${issue.title}”`,
    });
  }

  if (issue.featureRequestId) {
    await recomputeFeatureRequestStatus(issue.featureRequestId);
  }

  await recordActivity({
    actorId: user.id,
    action: "issue.status",
    targetType: "issue",
    targetId: issueId,
    summary: `Changed “${issue.title}” from ${formatIssueStatusLabel(issue.status)} to ${formatIssueStatusLabel(nextStatus)}`,
  });

  revalidateIssueCaches();
  return updated;
}

export async function postIssueMessage(
  user: SessionUser,
  issueId: string,
  input: MessageInput,
) {
  if (!canChat(user.role)) {
    throw new ServiceError("Forbidden", 403);
  }

  const issue = await prisma.issue.findUnique({ where: { id: issueId } });
  if (!issue) {
    throw new ServiceError("Not found", 404);
  }

  const message = await prisma.message.create({
    data: {
      issueId,
      authorId: user.id,
      body: input.body,
    },
    include: { author: { select: { id: true, name: true, role: true } } },
  });

  const recipients = [issue.createdById, issue.assigneeId].filter(
    (v): v is string => Boolean(v) && v !== user.id,
  );

  await notifyUsers(recipients, {
    issueId,
    type: "CHAT_MESSAGE",
    title: "New chat message",
    body: `${user.name}: ${input.body.slice(0, 120)}`,
  });

  await recordActivity({
    actorId: user.id,
    action: "issue.message",
    targetType: "issue",
    targetId: issueId,
    summary: `Posted a message on “${issue.title}”`,
  });

  return message;
}

export async function getIssueStats(user: SessionUser) {
  const [byStatus, total, assignedToMe, createdByMe, openUnassigned, recent] =
    await Promise.all([
      prisma.issue.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.issue.count(),
      user.role === "DEVELOPER" || user.role === "ADMIN"
        ? prisma.issue.count({ where: { assigneeId: user.id } })
        : Promise.resolve(0),
      user.role === "QA" || user.role === "ADMIN"
        ? prisma.issue.count({ where: { createdById: user.id } })
        : Promise.resolve(0),
      prisma.issue.count({
        where: {
          assigneeId: null,
          status: { in: ["OPEN", "REOPENED"] },
        },
      }),
      prisma.issue.findMany({
        take: 8,
        orderBy: { updatedAt: "desc" },
        include: {
          createdBy: { select: { name: true } },
          assignee: { select: { name: true } },
        },
      }),
    ]);

  const statusCounts = Object.fromEntries(
    byStatus.map((row) => [row.status, row._count._all]),
  );

  return {
    total,
    statusCounts,
    assignedToMe,
    createdByMe,
    openUnassigned,
    recent: recent.map((issue) => ({
      ...issue,
      createdAt: issue.createdAt.toISOString(),
      updatedAt: issue.updatedAt.toISOString(),
      acknowledgedAt: issue.acknowledgedAt?.toISOString() ?? null,
    })),
  };
}
