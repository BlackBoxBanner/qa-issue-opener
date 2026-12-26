import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { passwordChangeSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const sessionUser = await requireSession();
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = passwordChangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, passwordHash: true },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const valid = await bcrypt.compare(
      parsed.data.currentPassword,
      user.passwordHash,
    );
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 },
      );
    }

    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return NextResponse.json(
        { error: "New password must be different" },
        { status: 400 },
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await bcrypt.hash(parsed.data.newPassword, 12),
      },
    });

    await recordActivity({
      actorId: sessionUser.id,
      action: "password.change",
      targetType: "user",
      targetId: sessionUser.id,
      summary: "Changed own password",
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 },
    );
  }
}
