import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { revalidateIssueCaches } from "@/lib/revalidate-issues";
import { requireRole } from "@/lib/session";
import { userUpdateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const parsed = userUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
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

    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await ctx.params;
    if (id === admin.id) {
      return NextResponse.json({ error: "Cannot delete yourself" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, username: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Hard delete so the username can be reused.
    await prisma.$transaction(async (tx) => {
      await tx.issue.deleteMany({ where: { createdById: id } });
      await tx.issue.updateMany({
        where: { assigneeId: id },
        data: { assigneeId: null },
      });
      await tx.message.deleteMany({ where: { authorId: id } });
      await tx.issueStatusHistory.deleteMany({ where: { changedById: id } });
      await tx.notification.deleteMany({ where: { userId: id } });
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
    return NextResponse.json({ ok: true, deleted: true });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to remove user" }, { status: 500 });
  }
}
