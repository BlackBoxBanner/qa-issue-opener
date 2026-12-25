import { recordActivity, type ActivityAction } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import {
  chatCreateData,
  chatMessageWhere,
  messageBelongsToThread,
  type ChatThread,
} from "@/lib/chat-thread";
import { notifyUsers } from "@/lib/notifications";
import { canChat, type SessionUser } from "@/lib/permissions";
import { resolveBacklogItemId, resolveIssueId } from "@/lib/resolve-issue-id";
import { ServiceError } from "@/lib/services/errors";
import { getCurrentWorkspace, issueInWorkspaceWhere } from "@/lib/workspace";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

const authorSelect = { id: true, name: true, role: true } as const;

function clampLimit(limit?: number) {
  return Math.min(
    MAX_LIMIT,
    Math.max(1, limit ?? DEFAULT_LIMIT),
  );
}

async function assertWorkspaceBacklogItem(id: string) {
  const workspace = await getCurrentWorkspace();
  const item = await prisma.backlogItem.findFirst({
    where: { id, project: { workspaceId: workspace.id } },
    select: {
      id: true,
      code: true,
      title: true,
      issueId: true,
      createdById: true,
      assigneeId: true,
    },
  });
  if (!item) {
    throw new ServiceError("Backlog item not found", 404);
  }
  return item;
}

async function assertWorkspaceTask(id: string) {
  const workspace = await getCurrentWorkspace();
  const task = await prisma.task.findFirst({
    where: { id, project: { workspaceId: workspace.id } },
    select: {
      id: true,
      description: true,
      ownerId: true,
      backlogItem: { select: { code: true, title: true } },
    },
  });
  if (!task) {
    throw new ServiceError("Task not found", 404);
  }
  return task;
}

async function assertWorkspaceIssue(id: string) {
  const workspace = await getCurrentWorkspace();
  const issue = await prisma.issue.findFirst({
    where: {
      id,
      ...issueInWorkspaceWhere(workspace.id),
    },
    select: {
      id: true,
      code: true,
      title: true,
      createdById: true,
      assigneeId: true,
    },
  });
  if (!issue) {
    throw new ServiceError("Not found", 404);
  }
  return issue;
}

export async function resolveBacklogThread(
  idOrCode: string,
): Promise<ChatThread> {
  const id = await resolveBacklogItemId(idOrCode);
  if (!id) {
    throw new ServiceError("Backlog item not found", 404);
  }
  const item = await assertWorkspaceBacklogItem(id);
  return {
    kind: "backlog_item",
    backlogItemId: item.id,
    issueId: item.issueId,
  };
}

export async function resolveTaskThread(id: string): Promise<ChatThread> {
  const task = await assertWorkspaceTask(id);
  return { kind: "task", taskId: task.id };
}

export async function resolveIssueThread(
  idOrCode: string,
): Promise<ChatThread> {
  const backlogId = await resolveBacklogItemId(idOrCode);
  if (backlogId) {
    const item = await assertWorkspaceBacklogItem(backlogId);
    return {
      kind: "backlog_item",
      backlogItemId: item.id,
      issueId: item.issueId,
    };
  }
  const issueId = await resolveIssueId(idOrCode);
  if (!issueId) {
    throw new ServiceError("Not found", 404);
  }
  await assertWorkspaceIssue(issueId);
  return { kind: "issue", issueId };
}

export async function listThreadMessages(
  thread: ChatThread,
  opts: { before?: string | null; limit?: number } = {},
) {
  const limit = clampLimit(opts.limit);
  let beforeCreatedAt: Date | undefined;
  if (opts.before) {
    const cursor = await prisma.message.findUnique({
      where: { id: opts.before },
      select: {
        createdAt: true,
        issueId: true,
        backlogItemId: true,
        taskId: true,
      },
    });
    if (!cursor || !messageBelongsToThread(cursor, thread)) {
      throw new ServiceError("Invalid cursor", 400);
    }
    beforeCreatedAt = cursor.createdAt;
  }

  const rows = await prisma.message.findMany({
    where: {
      ...chatMessageWhere(thread),
      ...(beforeCreatedAt ? { createdAt: { lt: beforeCreatedAt } } : {}),
    },
    include: { author: { select: authorSelect } },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const messages = [...page].reverse().map((message) => ({
    ...message,
    createdAt: message.createdAt.toISOString(),
  }));

  return { messages, hasMore };
}

export async function postThreadMessage(
  user: SessionUser,
  thread: ChatThread,
  body: string,
) {
  if (!canChat(user.role)) {
    throw new ServiceError("Forbidden", 403);
  }

  let recipients: string[] = [];
  let targetType = "issue";
  let targetId = "";
  let action: ActivityAction = "issue.message";
  let summary = "";
  let notifyIssueId: string | undefined;
  let notifyTaskId: string | undefined;
  let notifyBacklogItemId: string | undefined;

  if (thread.kind === "backlog_item") {
    const item = await assertWorkspaceBacklogItem(thread.backlogItemId);
    recipients = [item.createdById, item.assigneeId].filter(
      (id): id is string => Boolean(id) && id !== user.id,
    );
    targetType = "backlog_item";
    targetId = item.id;
    action = "backlog_item.message";
    summary = `Posted a message on ${item.code} “${item.title}”`;
    notifyBacklogItemId = item.id;
  } else if (thread.kind === "task") {
    const task = await assertWorkspaceTask(thread.taskId);
    recipients = task.ownerId && task.ownerId !== user.id ? [task.ownerId] : [];
    targetType = "task";
    targetId = task.id;
    action = "task.message";
    const label = task.backlogItem
      ? `${task.backlogItem.code} “${task.backlogItem.title}”`
      : "task";
    summary = `Posted a message on task for ${label}`;
    notifyTaskId = task.id;
  } else {
    const issue = await assertWorkspaceIssue(thread.issueId);
    recipients = [issue.createdById, issue.assigneeId].filter(
      (id): id is string => Boolean(id) && id !== user.id,
    );
    targetType = "issue";
    targetId = issue.id;
    action = "issue.message";
    summary = `Posted a message on ${issue.code} “${issue.title}”`;
    notifyIssueId = issue.id;
  }

  const message = await prisma.message.create({
    data: chatCreateData(thread, user.id, body),
    include: { author: { select: authorSelect } },
  });

  await notifyUsers(recipients, {
    type: "CHAT_MESSAGE",
    title: "New chat message",
    body: `${user.name}: ${body.slice(0, 120)}`,
    issueId: notifyIssueId,
    taskId: notifyTaskId,
    backlogItemId: notifyBacklogItemId,
  });

  await recordActivity({
    actorId: user.id,
    action,
    targetType,
    targetId,
    summary,
  });

  return {
    ...message,
    createdAt: message.createdAt.toISOString(),
  };
}
