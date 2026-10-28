import { NextResponse } from "next/server";
import {
  activityRetentionCutoff,
  pruneExpiredActivity,
} from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";

const PAGE_SIZE = 50;

export async function GET(req: Request) {
  try {
    await requireRole(["ADMIN"]);
    await pruneExpiredActivity();

    const url = new URL(req.url);
    const userId = url.searchParams.get("userId")?.trim() || undefined;
    const cursor = url.searchParams.get("cursor")?.trim() || undefined;
    const since = activityRetentionCutoff();

    let beforeCreatedAt: Date | undefined;
    if (cursor) {
      const cursorRow = await prisma.activityLog.findUnique({
        where: { id: cursor },
        select: { createdAt: true },
      });
      if (!cursorRow || cursorRow.createdAt < since) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      beforeCreatedAt = cursorRow.createdAt;
    }

    const rows = await prisma.activityLog.findMany({
      where: {
        createdAt: {
          gte: since,
          ...(beforeCreatedAt ? { lt: beforeCreatedAt } : {}),
        },
        ...(userId ? { actorId: userId } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: PAGE_SIZE + 1,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        summary: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
          },
        },
      },
    });

    const hasMore = rows.length > PAGE_SIZE;
    const items = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
    const nextCursor = hasMore ? items[items.length - 1]?.id : null;

    return NextResponse.json({
      items: items.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor,
    });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json(
      { error: "Failed to load activity" },
      { status: 500 },
    );
  }
}
