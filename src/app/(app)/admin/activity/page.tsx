import { Suspense } from "react";
import {
  activityRetentionCutoff,
  pruneExpiredActivity,
} from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { PageLoading } from "@/components/page-loading";
import { AdminActivityClient } from "@/features/admin/activity-client";

export default function AdminActivityPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading activity" rows={8} />}>
      <AdminActivityContent />
    </Suspense>
  );
}

async function AdminActivityContent() {
  await pruneExpiredActivity();
  const since = activityRetentionCutoff();

  const [users, rows] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        active: true,
      },
    }),
    prisma.activityLog.findMany({
      where: { createdAt: { gte: since } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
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
    }),
  ]);

  return (
    <AdminActivityClient
      users={users}
      initialItems={rows.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      }))}
      initialNextCursor={
        rows.length === 50 ? (rows[rows.length - 1]?.id ?? null) : null
      }
    />
  );
}
