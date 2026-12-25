import { prisma } from "@/lib/db";
import { buildIssueListWhere } from "@/lib/issue-list-where";
import { issueWritesGoneError } from "@/lib/issue-writes";
import type { SessionUser } from "@/lib/permissions";
import { serializeIssueDetail } from "@/lib/serialize-issue";
import { formatCalendarDateString } from "@/lib/bangkok-calendar";
import type { z } from "zod";
import {
  issueCreateSchema,
  issueStatusSchema,
  messageSchema,
} from "@/lib/validators";
import { resolveIssueId } from "@/lib/resolve-issue-id";
import {
  listThreadMessages,
  postThreadMessage,
  resolveIssueThread,
} from "@/lib/services/chat";
import { ServiceError } from "@/lib/services/errors";
import {
  backlogWorkspaceWhere,
  fillStatusCounts,
  openUnassignedBacklogWhere,
} from "@/lib/dashboard-aggregates";
import {
  getCurrentWorkspace,
  issueInWorkspaceWhere,
} from "@/lib/workspace";
import type { Prisma } from "@/generated/prisma/client";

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
    q?: string;
    severity?: string;
    assignee?: string;
    page?: number;
  },
) {
  const page = Math.max(1, filters.page ?? 1);
  const skip = (page - 1) * PAGE_SIZE;

  const workspace = await getCurrentWorkspace();
  const listWhere = buildIssueListWhere({
    role: user.role,
    userId: user.id,
    scope: filters.scope,
    status: filters.status,
    area: filters.area,
    q: filters.q,
    severity: filters.severity,
    assignee: filters.assignee,
  }) as Prisma.IssueWhereInput;
  const where: Prisma.IssueWhereInput = {
    AND: [listWhere, issueInWorkspaceWhere(workspace.id)],
  };

  const [issues, total] = await Promise.all([
    prisma.issue.findMany({
      where,
      select: {
        id: true,
        seq: true,
        code: true,
        title: true,
        description: true,
        scope: true,
        severity: true,
        status: true,
        startDate: true,
        dueDate: true,
        createdById: true,
        assigneeId: true,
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
      startDate: formatCalendarDateString(issue.startDate),
      dueDate: formatCalendarDateString(issue.dueDate),
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getIssueDetail(issueIdOrCode: string) {
  const issueId = await resolveIssueId(issueIdOrCode);
  if (!issueId) {
    throw new ServiceError("Not found", 404);
  }

  const workspace = await getCurrentWorkspace();
  const issueWhere = {
    id: issueId,
    ...issueInWorkspaceWhere(workspace.id),
  };

  const [issue, messageTotal, recentMessages, statusHistory] =
    await Promise.all([
      prisma.issue.findFirst({
        where: issueWhere,
        include: {
          createdBy: {
            select: { id: true, name: true, username: true, role: true },
          },
          assignee: {
            select: { id: true, name: true, username: true, role: true },
          },
          testCases: {
            select: { id: true, code: true, title: true, status: true },
            orderBy: [{ code: "asc" }],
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

export async function createIssue(
  user: SessionUser,
  input: IssueCreateInput,
): Promise<never> {
  void user;
  void input;
  throw issueWritesGoneError();
}

/** @deprecated Issue status writes; HTTP 410. Use backlog item / task status. */
export async function changeIssueStatus(
  user: SessionUser,
  issueIdOrCode: string,
  input: IssueStatusInput,
): Promise<never> {
  void user;
  void issueIdOrCode;
  void input;
  throw issueWritesGoneError();
}

export async function postIssueMessage(
  user: SessionUser,
  issueIdOrCode: string,
  input: MessageInput,
) {
  const thread = await resolveIssueThread(issueIdOrCode);
  return postThreadMessage(user, thread, input.body);
}

export async function listIssueMessages(
  issueIdOrCode: string,
  opts: { before?: string | null; limit?: number } = {},
) {
  const thread = await resolveIssueThread(issueIdOrCode);
  return listThreadMessages(thread, opts);
}

export async function getIssueStats(user: SessionUser) {
  const workspace = await getCurrentWorkspace();
  const scoped = backlogWorkspaceWhere(workspace.id);

  const [byStatus, assignedToMe, createdByMe, openUnassigned, recent] =
    await Promise.all([
      prisma.backlogItem.groupBy({
        by: ["status"],
        where: scoped,
        _count: { _all: true },
      }),
      user.role === "DEVELOPER" || user.role === "ADMIN"
        ? prisma.backlogItem.count({
            where: { assigneeId: user.id, ...scoped },
          })
        : Promise.resolve(0),
      user.role === "QA" || user.role === "ADMIN"
        ? prisma.backlogItem.count({
            where: { createdById: user.id, ...scoped },
          })
        : Promise.resolve(0),
      prisma.backlogItem.count({
        where: openUnassignedBacklogWhere(workspace.id),
      }),
      prisma.backlogItem.findMany({
        where: scoped,
        take: 8,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          code: true,
          title: true,
          status: true,
          scope: true,
          severity: true,
          createdAt: true,
          updatedAt: true,
          createdBy: { select: { name: true } },
          assignee: { select: { name: true } },
        },
      }),
    ]);

  const total = byStatus.reduce((sum, row) => sum + row._count._all, 0);

  return {
    total,
    statusCounts: fillStatusCounts(byStatus),
    assignedToMe,
    createdByMe,
    openUnassigned,
    recent: recent.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      acknowledgedAt: null,
    })),
  };
}
