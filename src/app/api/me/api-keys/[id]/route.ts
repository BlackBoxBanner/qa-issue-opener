import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const user = await requireSession();
    const { id } = await ctx.params;

    const existing = await prisma.apiKey.findFirst({
      where: { id, userId: user.id, revokedAt: null },
      select: { id: true, name: true, prefix: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await prisma.apiKey.update({
      where: { id },
      data: { revokedAt: new Date() },
    });

    await recordActivity({
      actorId: user.id,
      action: "api_key.revoke",
      targetType: "api_key",
      targetId: id,
      summary: `Revoked API key “${existing.name}” (${existing.prefix}…)`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to revoke API key" }, { status: 500 });
  }
}
