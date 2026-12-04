import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { issueUpdateSchema } from "@/lib/validators";
import {
  canEditIssue,
  canAssignIssue,
  canEditSeverity,
  canEditIssueDates,
  canDeleteIssue,
} from "@/lib/permissions";
import { parseOptionalCalendarDate } from "@/lib/issue-dates";
import { formatCalendarDateString } from "@/lib/bangkok-calendar";
import { createNotification } from "@/lib/notifications";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { resolveIssueId } from "@/lib/resolve-issue-id";
import { serializeIssueDetail } from "@/lib/serialize-issue";

type Ctx = { params: Promise<{ id: string }> };

const INITIAL_MESSAGE_LIMIT = 50;
const STATUS_HISTORY_LIMIT = 20;

export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSession();
    const { id: idOrCode } = await ctx.params;
    const id = await resolveIssueId(idOrCode);
    if (!id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const [issue, messageTotal, recentMessages, statusHistory] =
      await Promise.all([
        prisma.issue.findUnique({
          where: { id },
          include: {
            createdBy: {
              select: { id: true, name: true, username: true, role: true },
            },
            assignee: {
              select: { id: true, name: true, username: true, role: true },
            },
          },
        }),
        prisma.message.count({ where: { issueId: id } }),
        prisma.message.findMany({
          where: { issueId: id },
          include: {
            author: { select: { id: true, name: true, role: true } },
          },
          orderBy: { createdAt: "desc" },
          take: INITIAL_MESSAGE_LIMIT,
        }),
        prisma.issueStatusHistory.findMany({
          where: { issueId: id },
          include: { changedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
          take: STATUS_HISTORY_LIMIT,
        }),
      ]);

    if (!issue) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const messages = [...recentMessages].reverse();
    const history = [...statusHistory].reverse();

    return NextResponse.json({
      issue: serializeIssueDetail(
        {
          ...issue,
          statusHistory: history,
          messages,
        },
        messageTotal > messages.length,
      ),
    });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load issue" }, { status: 500 });
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id: idOrCode } = await ctx.params;
    const id = await resolveIssueId(idOrCode);
    if (!id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const existing = await prisma.issue.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = issueUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const data = parsed.data;
    const wantsContentEdit =
      data.title !== undefined ||
      data.reproductionSteps !== undefined ||
      data.expectedResult !== undefined ||
      data.actualResult !== undefined ||
      data.mediaUrls !== undefined ||
      data.scope !== undefined;
    const wantsSeverity = data.severity !== undefined;
    const wantsAssignee = data.assigneeId !== undefined;
    const wantsStartDate = data.startDate !== undefined;
    const wantsDueDate = data.dueDate !== undefined;
    const wantsDates = wantsStartDate || wantsDueDate;

    if (
      !wantsContentEdit &&
      !wantsAssignee &&
      !wantsSeverity &&
      !wantsDates
    ) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    if (
      wantsContentEdit &&
      !canEditIssue(user.role, existing.status, existing.createdById, user.id)
    ) {
      return NextResponse.json(
        { error: "Issue is locked after developer acknowledgment" },
        { status: 403 },
      );
    }

    if (wantsAssignee && !canAssignIssue(user.role)) {
      return NextResponse.json(
        { error: "Only developers and admins can assign issues" },
        { status: 403 },
      );
    }

    if (wantsSeverity && !canEditSeverity(user.role)) {
      return NextResponse.json(
        { error: "Only developers and admins can set severity" },
        { status: 403 },
      );
    }

    if (
      wantsDates &&
      !canEditIssueDates(user.role, existing.createdById, user.id)
    ) {
      return NextResponse.json(
        { error: "You cannot edit dates on this issue" },
        { status: 403 },
      );
    }

    let parsedStartDate: Date | null | undefined;
    let parsedDueDate: Date | null | undefined;
    try {
      if (wantsStartDate) {
        parsedStartDate = parseOptionalCalendarDate(data.startDate);
      }
      if (wantsDueDate) {
        parsedDueDate = parseOptionalCalendarDate(data.dueDate);
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid calendar date; use YYYY-MM-DD" },
        { status: 400 },
      );
    }

    if (wantsAssignee && data.assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: {
          id: data.assigneeId,
          active: true,
          role: { in: ["DEVELOPER", "ADMIN"] },
        },
        select: { id: true },
      });
      if (!assignee) {
        return NextResponse.json(
          { error: "Assignee must be an active developer or admin" },
          { status: 400 },
        );
      }
    }

    const issue = await prisma.issue.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.reproductionSteps !== undefined
          ? { reproductionSteps: data.reproductionSteps }
          : {}),
        ...(data.expectedResult !== undefined
          ? { expectedResult: data.expectedResult }
          : {}),
        ...(data.actualResult !== undefined
          ? { actualResult: data.actualResult }
          : {}),
        ...(data.mediaUrls !== undefined ? { mediaUrls: data.mediaUrls } : {}),
        ...(data.scope !== undefined ? { scope: data.scope } : {}),
        ...(data.severity !== undefined ? { severity: data.severity } : {}),
        ...(wantsAssignee ? { assigneeId: data.assigneeId } : {}),
        ...(wantsStartDate ? { startDate: parsedStartDate } : {}),
        ...(wantsDueDate ? { dueDate: parsedDueDate } : {}),
      },
      include: {
        createdBy: {
          select: { id: true, name: true, username: true, role: true },
        },
        assignee: {
          select: { id: true, name: true, username: true, role: true },
        },
      },
    });

    if (
      wantsAssignee &&
      data.assigneeId &&
      data.assigneeId !== existing.assigneeId &&
      data.assigneeId !== user.id
    ) {
      await createNotification({
        userId: data.assigneeId,
        issueId: id,
        type: "ISSUE_ASSIGNED",
        title: "Issue assigned to you",
        body: `You were assigned ${existing.code} “${existing.title}”`,
      });
    }

    const parts: string[] = [];
    if (wantsContentEdit) parts.push("content");
    if (wantsAssignee) parts.push("assignee");
    if (wantsSeverity) parts.push("severity");
    if (wantsDates) parts.push("dates");
    await recordActivity({
      actorId: user.id,
      action: "issue.update",
      targetType: "issue",
      targetId: id,
      summary: `Updated ${parts.join(", ")} on ${issue.code} “${issue.title}”`,
    });

    revalidateIssueCaches();
    return NextResponse.json({
      issue: {
        ...issue,
        createdAt: issue.createdAt.toISOString(),
        updatedAt: issue.updatedAt.toISOString(),
        acknowledgedAt: issue.acknowledgedAt?.toISOString() ?? null,
        startDate: formatCalendarDateString(issue.startDate),
        dueDate: formatCalendarDateString(issue.dueDate),
      },
    });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    if (!canDeleteIssue(user.role)) {
      return NextResponse.json(
        { error: "Only admins can delete issues" },
        { status: 403 },
      );
    }

    const { id: idOrCode } = await ctx.params;
    const id = await resolveIssueId(idOrCode);
    if (!id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const existing = await prisma.issue.findUnique({
      where: { id },
      select: { id: true, code: true, title: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await prisma.issue.delete({ where: { id } });
    await recordActivity({
      actorId: user.id,
      action: "issue.delete",
      targetType: "issue",
      targetId: id,
      summary: `Deleted issue ${existing.code} “${existing.title}”`,
    });
    revalidateIssueCaches();
    return NextResponse.json({ ok: true, deleted: true });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to delete issue" }, { status: 500 });
  }
}
