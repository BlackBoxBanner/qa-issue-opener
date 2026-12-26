import { NextResponse } from "next/server";
import {
  buildBacklogAgentPrompt,
  NOISY_BACKLOG_PROMPT_ACTIONS,
} from "@/lib/backlog-agent-prompt";
import {
  backlogPlanningState,
  countPlannedTasks,
} from "@/lib/backlog-progress";
import { chatMessageWhere } from "@/lib/chat-thread";
import { prisma } from "@/lib/db";
import { canCopyAgentPrompt } from "@/lib/permissions";
import { getBacklogItem } from "@/lib/services/backlog";
import { resolveBacklogThread } from "@/lib/services/chat";
import { ServiceError } from "@/lib/services/errors";
import { listFunctionalRequirementsForBacklogItem } from "@/lib/services/functional-requirements";
import { requireSession } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

const MAX_LOG_ROWS = 500;
const MAX_MESSAGES = 500;
const MAX_TASK_MESSAGES = 500;
const MAX_TEST_CASES = 100;

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    if (!canCopyAgentPrompt(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await ctx.params;
    const item = await getBacklogItem(id);
    const thread = await resolveBacklogThread(item.id);
    const taskIds = (item.tasks ?? []).map((t) => t.id);

    const activityWhere = {
      action: { notIn: [...NOISY_BACKLOG_PROMPT_ACTIONS] },
      OR: [
        { targetType: "backlog_item", targetId: item.id },
        ...(taskIds.length > 0
          ? [{ targetType: "task", targetId: { in: taskIds } }]
          : []),
      ],
    };

    const testCaseWhere = {
      OR: [
        { backlogItemId: item.id },
        ...(taskIds.length > 0 ? [{ taskId: { in: taskIds } }] : []),
        ...(item.issueId ? [{ issueId: item.issueId }] : []),
      ],
    };

    const messageWhere = chatMessageWhere(thread);
    const taskMessageWhere =
      taskIds.length > 0 ? { taskId: { in: taskIds } } : null;

    const [
      linkedRequirements,
      fullTicket,
      testCases,
      testCasesTotal,
      activityRows,
      activityTotal,
      statusHistoryRows,
      statusHistoryTotal,
      messageRowsDesc,
      messagesTotal,
      taskMessageRowsDesc,
      taskMessagesTotal,
    ] = await Promise.all([
      listFunctionalRequirementsForBacklogItem(item.id),
      item.ticket
        ? prisma.ticket.findUnique({
            where: { id: item.ticket.id },
            select: {
              id: true,
              title: true,
              status: true,
              description: true,
              ticketType: true,
              affectedAudience: true,
              affectedAudienceOther: true,
              affectedReach: true,
              affectedEmotion: true,
              analysisNotes: true,
              issueNotes: true,
              infoRequestNote: true,
              screenshotUrls: true,
              wireframeUrls: true,
              videoUrls: true,
            },
          })
        : Promise.resolve(null),
      prisma.testCase.findMany({
        where: testCaseWhere,
        select: {
          id: true,
          code: true,
          title: true,
          suite: true,
          feature: true,
          page: true,
          status: true,
          priority: true,
          platform: true,
          precondition: true,
          steps: true,
          expectedResult: true,
          actualResult: true,
          remarks: true,
          taskId: true,
        },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        take: MAX_TEST_CASES,
      }),
      prisma.testCase.count({ where: testCaseWhere }),
      prisma.activityLog.findMany({
        where: activityWhere,
        include: {
          actor: {
            select: { id: true, name: true, username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: MAX_LOG_ROWS,
      }),
      prisma.activityLog.count({ where: activityWhere }),
      item.issueId
        ? prisma.issueStatusHistory.findMany({
            where: { issueId: item.issueId },
            include: {
              changedBy: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: "desc" },
            take: MAX_LOG_ROWS,
          })
        : Promise.resolve([]),
      item.issueId
        ? prisma.issueStatusHistory.count({ where: { issueId: item.issueId } })
        : Promise.resolve(0),
      prisma.message.findMany({
        where: messageWhere,
        include: {
          author: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
        take: MAX_MESSAGES,
      }),
      prisma.message.count({ where: messageWhere }),
      taskMessageWhere
        ? prisma.message.findMany({
            where: taskMessageWhere,
            include: {
              author: { select: { id: true, name: true, role: true } },
            },
            orderBy: { createdAt: "desc" },
            take: MAX_TASK_MESSAGES,
          })
        : Promise.resolve([]),
      taskMessageWhere
        ? prisma.message.count({ where: taskMessageWhere })
        : Promise.resolve(0),
    ]);

    const taskMessagesByTaskId = new Map<
      string,
      Array<{
        id: string;
        body: string;
        createdAt: string;
        author: { id: string; name: string; role: string };
      }>
    >();
    for (const msg of [...taskMessageRowsDesc].reverse()) {
      if (!msg.taskId) continue;
      const list = taskMessagesByTaskId.get(msg.taskId) ?? [];
      list.push({
        id: msg.id,
        body: msg.body,
        createdAt: msg.createdAt.toISOString(),
        author: msg.author,
      });
      taskMessagesByTaskId.set(msg.taskId, list);
    }

    const planningState = backlogPlanningState({
      sprintId: item.sprintId,
      sprintCompletedId: item.sprintCompletedId,
      taskStatuses: item.taskStatuses ?? [],
      totalTaskCount: countPlannedTasks(item.tasks ?? []),
      status: item.status,
    });

    const prompt = buildBacklogAgentPrompt({
      ...item,
      ticket: fullTicket ?? item.ticket,
      planningState,
      linkedRequirements,
      testCases,
      tasks: (item.tasks ?? []).map((task) => ({
        ...task,
        messages: taskMessagesByTaskId.get(task.id) ?? [],
      })),
      activity: [...activityRows].reverse().map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      statusHistory: [...statusHistoryRows].reverse().map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      messages: [...messageRowsDesc].reverse().map((msg) => ({
        id: msg.id,
        body: msg.body,
        createdAt: msg.createdAt.toISOString(),
        author: msg.author,
      })),
      truncation: {
        messagesTotal,
        taskMessagesTotal,
        logsTotal: activityTotal + statusHistoryTotal,
        testCasesTotal,
      },
    });

    return NextResponse.json({ prompt, code: item.code });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Failed to build backlog prompt" },
      { status: 500 },
    );
  }
}
