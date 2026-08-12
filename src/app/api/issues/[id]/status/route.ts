import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { issueStatusSchema } from "@/lib/validators";
import {
  canAcceptIssue,
  canTransitionTo,
  statusOptionsFor,
} from "@/lib/permissions";
import { createNotification, notifyUsers } from "@/lib/notifications";
import { getSettingBool } from "@/lib/settings";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { formatIssueStatusLabel, type AppIssueStatus } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;
    const body = await req.json();
    const parsed = issueStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const issue = await prisma.issue.findUnique({ where: { id } });
    if (!issue) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const nextStatus = parsed.data.status as AppIssueStatus;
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
      return NextResponse.json(
        {
          error:
            allowed.length === 0
              ? "You cannot change status on this issue"
              : `Cannot move from ${formatIssueStatusLabel(issue.status)} to ${formatIssueStatusLabel(nextStatus)}`,
        },
        { status: 400 },
      );
    }

    const isReopen = nextStatus === "REOPENED";
    const isCancel = nextStatus === "CLOSED";
    const isBacklog = nextStatus === "OPEN";
    const isStartWork =
      nextStatus === "IN_PROGRESS" &&
      (issue.status === "OPEN" || issue.status === "REOPENED");

    if (isStartWork && !canAcceptIssue(user.role)) {
      return NextResponse.json({ error: "Cannot start work" }, { status: 403 });
    }

    const autoAssign = await getSettingBool("auto_assign_on_ack", true);
    const assigneeId =
      parsed.data.assigneeId !== undefined
        ? parsed.data.assigneeId
        : isStartWork && !issue.assigneeId && autoAssign
          ? user.id
          : issue.assigneeId;

    const clearAck = isBacklog || isReopen || isCancel;
    const setAck = isStartWork && !issue.acknowledgedAt;

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.issue.update({
        where: { id },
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
          issueId: id,
          fromStatus: issue.status,
          toStatus: nextStatus,
          changedById: user.id,
          note: parsed.data.note,
        },
      });

      return result;
    });

    const recipients = [issue.createdById, issue.assigneeId, assigneeId].filter(
      (v): v is string => Boolean(v) && v !== user.id,
    );

    await notifyUsers(recipients, {
      issueId: id,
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
        issueId: id,
        type: "ISSUE_ASSIGNED",
        title: "Issue assigned to you",
        body: `You were assigned “${issue.title}”`,
      });
    }

    revalidateIssueCaches();
    return NextResponse.json({ issue: updated });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to update status" }, { status: 500 });
  }
}
