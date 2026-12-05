import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { getActiveDevelopers } from "@/lib/developers";
import { resolveIssueId } from "@/lib/resolve-issue-id";
import { serializeIssueDetail } from "@/lib/serialize-issue";
import {
  canAssignIssue,
  canChangeIssueStatus,
  canChat,
  canDeleteIssue,
  canEditIssue,
  canEditSeverity,
  canCopyAgentPrompt,
  canEditIssueDates,
  canManageTestCases,
  statusOptionsFor,
} from "@/lib/permissions";
import {
  ChatLoading,
  DetailLoading,
  HistoryLoading,
} from "@/components/page-loading";
import { StatusHistoryList } from "@/components/status-history-list";
import { IssueChat } from "@/components/issue-chat";
import { IssueDetailClient } from "@/features/issues/issue-detail-client";
import type { AppIssueStatus, AppRole } from "@/lib/types";

const INITIAL_MESSAGE_LIMIT = 50;
const STATUS_HISTORY_LIMIT = 20;

export default function IssuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <IssueContent params={params} />
    </Suspense>
  );
}

async function IssueContent({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session!.user;
  const { id: idOrCode } = await params;
  const id = await resolveIssueId(idOrCode);
  if (!id) notFound();
  const canAssign = canAssignIssue(user.role);

  const [issue, developers] = await Promise.all([
    prisma.issue.findUnique({
      where: { id },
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
    canAssign ? getActiveDevelopers() : Promise.resolve([]),
  ]);

  if (!issue) notFound();

  const statusOptions = statusOptionsFor(
    user.role,
    issue.status,
    issue.createdById,
    user.id,
  );

  const core = serializeIssueDetail(
    {
      ...issue,
      statusHistory: [],
      messages: [],
    },
    false,
  );

  return (
    <IssueDetailClient
      key={`${issue.id}-${core.updatedAt}`}
      issue={{
        id: core.id,
        code: core.code,
        title: core.title,
        description: core.description,
        expectedResult: core.expectedResult,
        actualResult: core.actualResult,
        reproductionSteps: core.reproductionSteps,
        mediaUrls: core.mediaUrls,
        scope: core.scope as typeof issue.scope,
        severity: (core.severity as typeof issue.severity) ?? null,
        status: core.status as AppIssueStatus,
        acknowledgedAt: core.acknowledgedAt,
        createdById: core.createdById,
        assigneeId: core.assigneeId,
        startDate: core.startDate,
        dueDate: core.dueDate,
        testCases: core.testCases,
        createdAt: core.createdAt,
        updatedAt: core.updatedAt,
        createdBy: {
          ...core.createdBy,
          role: core.createdBy.role as AppRole,
        },
        assignee: core.assignee
          ? {
              ...core.assignee,
              role: core.assignee.role as AppRole,
            }
          : null,
      }}
      developers={developers}
      canEdit={canEditIssue(
        user.role,
        issue.status,
        issue.createdById,
        user.id,
      )}
      canDelete={canDeleteIssue(user.role)}
      canAssign={canAssign}
      canEditSeverity={canEditSeverity(user.role)}
      canCopyAgentPrompt={canCopyAgentPrompt(user.role)}
      canManageTestCases={canManageTestCases(user.role as AppRole)}
      canEditDates={canEditIssueDates(user.role, issue.createdById, user.id)}
      canChangeStatus={canChangeIssueStatus(
        user.role,
        issue.status,
        issue.createdById,
        user.id,
      )}
      statusOptions={statusOptions}
      historySlot={
        <Suspense fallback={<HistoryLoading />}>
          <IssueHistorySection issueId={id} />
        </Suspense>
      }
      chatSlot={
        <Suspense fallback={<ChatLoading />}>
          <IssueChatSection
            issueId={id}
            userId={user.id}
            canPost={canChat(user.role)}
          />
        </Suspense>
      }
    />
  );
}

async function IssueHistorySection({ issueId }: { issueId: string }) {
  const statusHistory = await prisma.issueStatusHistory.findMany({
    where: { issueId },
    include: { changedBy: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: STATUS_HISTORY_LIMIT,
  });

  const items = [...statusHistory].reverse().map((h) => ({
    id: h.id,
    fromStatus: h.fromStatus as AppIssueStatus | null,
    toStatus: h.toStatus as AppIssueStatus,
    note: h.note,
    createdAt: h.createdAt.toISOString(),
    changedBy: h.changedBy,
  }));

  return <StatusHistoryList items={items} />;
}

async function IssueChatSection({
  issueId,
  userId,
  canPost,
}: {
  issueId: string;
  userId: string;
  canPost: boolean;
}) {
  const [messageTotal, recentMessages] = await Promise.all([
    prisma.message.count({ where: { issueId } }),
    prisma.message.findMany({
      where: { issueId },
      include: { author: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: INITIAL_MESSAGE_LIMIT,
    }),
  ]);

  const messages = [...recentMessages].reverse().map((m) => ({
    id: m.id,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    author: {
      id: m.author.id,
      name: m.author.name,
      role: m.author.role,
    },
  }));

  return (
    <IssueChat
      issueId={issueId}
      initialMessages={messages}
      currentUserId={userId}
      initialHasMore={messageTotal > messages.length}
      canPost={canPost}
    />
  );
}
