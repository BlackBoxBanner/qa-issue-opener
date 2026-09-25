import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";

export async function GET() {
  try {
    const user = await requireSession();
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          issue: { select: { id: true, title: true } },
          featureRequest: { select: { id: true, title: true } },
        },
      }),
      prisma.notification.count({
        where: { userId: user.id, read: false },
      }),
    ]);
    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireSession();
    const body = await req.json().catch(() => ({}));
    const ids: string[] | undefined = body.ids;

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
    return NextResponse.json({ error: "Failed to mark read" }, { status: 500 });
  }
}
