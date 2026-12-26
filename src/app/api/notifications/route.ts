import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";

const markReadSchema = z.object({
  ids: z.array(z.string().min(1)).max(200).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireSession();
    const summaryOnly = new URL(req.url).searchParams.get("summary") === "1";

    if (summaryOnly) {
      const [latest, unreadCount] = await Promise.all([
        prisma.notification.findFirst({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          select: { id: true, createdAt: true },
        }),
        prisma.notification.count({
          where: { userId: user.id, read: false },
        }),
      ]);
      return NextResponse.json(
        {
          unreadCount,
          latestId: latest?.id ?? null,
          latestCreatedAt: latest?.createdAt.toISOString() ?? null,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          issue: { select: { id: true, title: true } },
          ticket: { select: { id: true, title: true } },
          task: {
            select: {
              id: true,
              code: true,
              backlogItem: { select: { id: true, code: true, title: true } },
            },
          },
          backlogItem: { select: { id: true, code: true, title: true } },
        },
      }),
      prisma.notification.count({
        where: { userId: user.id, read: false },
      }),
    ]);
    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[GET /api/notifications]", error);
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireSession();
    const body = await req.json().catch(() => ({}));
    const parsed = markReadSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const ids = parsed.data.ids;

    await prisma.notification.updateMany({
      where: {
        userId: user.id,
        read: false,
        ...(ids?.length ? { id: { in: ids } } : {}),
      },
      data: { read: true },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[PATCH /api/notifications]", error);
    return NextResponse.json({ error: "Failed to mark read" }, { status: 500 });
  }
}
