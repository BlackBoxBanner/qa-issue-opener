import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDistanceToNow } from "date-fns";

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading dashboard" rows={4} />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const session = await auth();
  const user = session!.user;

  const [byStatus, total, assignedToMe, createdByMe, openUnassigned, recent] =
    await Promise.all([
      prisma.issue.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.issue.count(),
      user.role === "DEVELOPER" || user.role === "ADMIN"
        ? prisma.issue.count({ where: { assigneeId: user.id } })
        : Promise.resolve(0),
      user.role === "QA" || user.role === "ADMIN"
        ? prisma.issue.count({ where: { createdById: user.id } })
        : Promise.resolve(0),
      prisma.issue.count({
        where: { assigneeId: null, status: { in: ["OPEN", "REOPENED"] } },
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
  ) as Record<string, number>;

  const tiles = [
    { label: "Total issues", value: total },
    { label: "Open / reopened", value: (statusCounts.OPEN ?? 0) + (statusCounts.REOPENED ?? 0) },
    { label: "In progress", value: statusCounts.IN_PROGRESS ?? 0 },
    { label: "Deploy pending", value: statusCounts.DEPLOY_PENDING ?? 0 },
    { label: "Ready to ship", value: statusCounts.READY_TO_SHIP ?? 0 },
    { label: "Resolved", value: statusCounts.RESOLVED ?? 0 },
    { label: "Unassigned queue", value: openUnassigned },
    user.role === "QA"
      ? { label: "My reports", value: createdByMe }
      : { label: "Assigned to me", value: assignedToMe },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Status report</h1>
          <p className="text-sm text-slate-500">
            Counts, assignments, and recent activity across the issue pipeline.
          </p>
        </div>
        {user.role === "QA" && (
          <Link
            href="/issues/new"
            prefetch
            className="inline-flex h-10 items-center rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
          >
            New issue
          </Link>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <Card key={tile.label}>
            <CardHeader className="pb-2">
              <CardDescription>{tile.label}</CardDescription>
              <CardTitle className="text-3xl tabular-nums">{tile.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent issues</CardTitle>
          <CardDescription>Latest updates across the board</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">No issues yet.</p>
          ) : (
            recent.map((issue) => (
              <HoverPrefetchLink
                key={issue.id}
                href={`/issues/${issue.id}`}
                className="flex flex-col gap-2 rounded-lg border border-slate-100 px-3 py-3 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{issue.title}</p>
                  <p className="text-xs text-slate-500">
                    {issue.createdBy.name}
                    {issue.assignee ? ` → ${issue.assignee.name}` : " · unassigned"} ·{" "}
                    {formatDistanceToNow(issue.updatedAt, { addSuffix: true })}
                  </p>
                </div>
                <StatusBadge status={issue.status} />
              </HoverPrefetchLink>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
