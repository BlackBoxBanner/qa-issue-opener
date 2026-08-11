import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";

export async function GET() {
  try {
    const user = await requireSession();

    const [byStatus, total, assignedToMe, createdByMe, openUnassigned, recent] =
      await Promise.all([
        prisma.issue.groupBy({
          by: ["status"],
          _count: { _all: true },
        }),
        prisma.issue.count(),
        user.role === "DEVELOPER" || user.role === "ADMIN"
          ? prisma.issue.count({ where: { assigneeId: user.id } })
          : Promise.resolve(0),
        user.role === "QA" || user.role === "ADMIN"
          ? prisma.issue.count({ where: { createdById: user.id } })
          : Promise.resolve(0),
        prisma.issue.count({
          where: {
            assigneeId: null,
            status: { in: ["OPEN", "REOPENED"] },
          },
        }),
        prisma.issue.findMany({
          take: 8,
          orderBy: { updatedAt: "desc" },
          include: {
            createdBy: { select: { name: true } },
            assignee: { select: { name: true } },
          },
        }),
      ]);

    const statusCounts = Object.fromEntries(
      byStatus.map((row) => [row.status, row._count._all]),
    );

    return NextResponse.json({
      total,
      statusCounts,
      assignedToMe,
      createdByMe,
      openUnassigned,
      recent,
    });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Failed to load stats" }, { status: 500 });
  }
}
