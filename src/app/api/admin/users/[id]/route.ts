import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import {
  revalidateIssueCaches,
  revalidateUserCaches,
} from "@/lib/revalidate-issues";
import { requireRole } from "@/lib/session";
import { userUpdateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await ctx.params;
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = userUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }

    if (id === admin.id && parsed.data.active === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own account" },
        { status: 400 },
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.active !== undefined) data.active = parsed.data.active;
    if (parsed.data.role !== undefined) data.role = parsed.data.role;
    if (parsed.data.password) {
      data.passwordHash = await bcrypt.hash(parsed.data.password, 12);
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });

    const parts: string[] = [];
    if (parsed.data.name !== undefined) parts.push("name");
    if (parsed.data.role !== undefined) parts.push("role");
    if (parsed.data.active !== undefined) {
      parts.push(parsed.data.active ? "restored" : "removed");
    }
    if (parsed.data.password) parts.push("password");
    await recordActivity({
      actorId: admin.id,
      action: "user.update",
      targetType: "user",
      targetId: user.id,
      summary: `Updated ${parts.join(", ") || "account"} for ${user.name} (@${user.username})`,
    });

    revalidateUserCaches();
    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof Response) return error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    console.error("[PATCH /api/admin/users/[id]]", error);
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 },
    );
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await ctx.params;
    if (id === admin.id) {
      return NextResponse.json(
        { error: "Cannot delete yourself" },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, username: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Hard delete so the username can be reused, respecting FK constraints.
    await prisma.$transaction(async (tx) => {
      await tx.ticket.updateMany({
        where: { acknowledgingById: id, status: "ACKNOWLEDGING" },
        data: {
          status: "OPEN",
          acknowledgingById: null,
          acknowledgingStartedAt: null,
        },
      });
      await tx.ticket.updateMany({
        where: { acknowledgingById: id },
        data: { acknowledgingById: null, acknowledgingStartedAt: null },
      });
      await tx.ticket.updateMany({
        where: { acknowledgedById: id },
        data: { acknowledgedById: null },
      });
      await tx.$executeRaw`
        UPDATE "Ticket"
        SET "requestById" = "openedById"
        WHERE "requestById" = ${id} AND "openedById" <> ${id}
      `;
      await tx.$executeRaw`
        UPDATE "Ticket"
        SET "recordById" = "openedById"
        WHERE "recordById" = ${id} AND "openedById" <> ${id}
      `;

      // Preserve QA test cases by reassigning ownership to the deleting admin.
      await tx.testCase.updateMany({
        where: { createdById: id },
        data: { createdById: admin.id },
      });
      await tx.testCase.updateMany({
        where: { updatedById: id },
        data: { updatedById: admin.id },
      });

      const [userTickets, userBacklogItems, userTasks, userIssues] =
        await Promise.all([
          tx.ticket.findMany({
            where: { openedById: id },
            select: { id: true },
          }),
          tx.backlogItem.findMany({
            where: { createdById: id },
            select: { id: true },
          }),
          tx.task.findMany({
            where: {
              OR: [{ ownerId: id }, { backlogItem: { createdById: id } }],
            },
            select: { id: true },
          }),
          tx.issue.findMany({
            where: { createdById: id },
            select: { id: true },
          }),
        ]);

      const ticketIds = userTickets.map((t) => t.id);
      const backlogItemIds = userBacklogItems.map((b) => b.id);
      const taskIds = userTasks.map((t) => t.id);
      const issueIds = userIssues.map((i) => i.id);

      await tx.notification.deleteMany({
        where: {
          OR: [
            { userId: id },
            ...(ticketIds.length ? [{ ticketId: { in: ticketIds } }] : []),
            ...(backlogItemIds.length
              ? [{ backlogItemId: { in: backlogItemIds } }]
              : []),
            ...(taskIds.length ? [{ taskId: { in: taskIds } }] : []),
            ...(issueIds.length ? [{ issueId: { in: issueIds } }] : []),
          ],
        },
      });
      await tx.message.deleteMany({
        where: {
          OR: [
            { authorId: id },
            ...(backlogItemIds.length
              ? [{ backlogItemId: { in: backlogItemIds } }]
              : []),
            ...(taskIds.length ? [{ taskId: { in: taskIds } }] : []),
            ...(issueIds.length ? [{ issueId: { in: issueIds } }] : []),
          ],
        },
      });
      await tx.testCase.updateMany({
        where: {
          OR: [
            ...(backlogItemIds.length
              ? [{ backlogItemId: { in: backlogItemIds } }]
              : []),
            ...(taskIds.length ? [{ taskId: { in: taskIds } }] : []),
            ...(issueIds.length ? [{ issueId: { in: issueIds } }] : []),
          ],
        },
        data: { backlogItemId: null, taskId: null, issueId: null },
      });

      if (taskIds.length) {
        await tx.task.deleteMany({ where: { id: { in: taskIds } } });
      }
      if (ticketIds.length) {
        await tx.ticket.deleteMany({ where: { id: { in: ticketIds } } });
      }
      await tx.backlogItem.updateMany({
        where: { assigneeId: id },
        data: { assigneeId: null },
      });
      if (backlogItemIds.length) {
        await tx.backlogItem.deleteMany({
          where: { id: { in: backlogItemIds } },
        });
      }
      await tx.issueStatusHistory.deleteMany({ where: { changedById: id } });
      if (issueIds.length) {
        await tx.issue.deleteMany({ where: { id: { in: issueIds } } });
      }
      await tx.issue.updateMany({
        where: { assigneeId: id },
        data: { assigneeId: null },
      });
      await tx.apiKey.deleteMany({ where: { userId: id } });
      await tx.activityLog.deleteMany({ where: { actorId: id } });
      await tx.appSetting.updateMany({
        where: { updatedById: id },
        data: { updatedById: null },
      });
      await tx.userPreference.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    });

    await recordActivity({
      actorId: admin.id,
      action: "user.delete",
      targetType: "user",
      targetId: id,
      summary: `Deleted user ${existing.name} (@${existing.username})`,
    });

    revalidateIssueCaches();
    revalidateUserCaches();
    return NextResponse.json({ ok: true, deleted: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[DELETE /api/admin/users/[id]]", error);
    return NextResponse.json(
      { error: "Failed to remove user" },
      { status: 500 },
    );
  }
}
