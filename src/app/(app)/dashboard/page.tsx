import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@/auth";
import { getDashboardStats } from "@/lib/dashboard-stats";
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
import type { AppIssueStatus } from "@/lib/types";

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

  const {
    statusCounts,
    total,
    openUnassigned,
    assignedToMe,
    createdByMe,
    recent,
  } = await getDashboardStats(user.id, user.role);

  const tiles = [
    { label: "Total issues", value: total },
    {
      label: "Backlog / re-open",
      value: (statusCounts.OPEN ?? 0) + (statusCounts.REOPENED ?? 0),
    },
    { label: "In progress", value: statusCounts.IN_PROGRESS ?? 0 },
    { label: "Deploy pending", value: statusCounts.DEPLOY_PENDING ?? 0 },
    { label: "Ready to ship", value: statusCounts.READY_TO_SHIP ?? 0 },
    { label: "Resolved", value: statusCounts.RESOLVED ?? 0 },
    { label: "Cancelled", value: statusCounts.CLOSED ?? 0 },
    { label: "Unassigned queue", value: openUnassigned },
    user.role === "QA"
      ? { label: "My reports", value: createdByMe }
      : { label: "Assigned to me", value: assignedToMe },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--ink)]">Status report</h1>
          <p className="text-sm text-[var(--muted)]">
            Counts, assignments, and recent activity across the issue pipeline.
          </p>
        </div>
        {user.role === "QA" && (
          <Link
            href="/issues/new"
            prefetch
            className="inline-flex h-10 items-center rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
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
            <p className="text-sm text-[var(--muted)]">No issues yet.</p>
          ) : (
            recent.map((issue) => (
              <HoverPrefetchLink
                key={issue.id}
                href={`/issues/${issue.id}`}
                className="flex flex-col gap-2 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--ink)]">{issue.title}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {issue.createdBy.name}
                    {issue.assignee ? ` → ${issue.assignee.name}` : " · unassigned"} ·{" "}
                    {formatDistanceToNow(issue.updatedAt, { addSuffix: true })}
                  </p>
                </div>
                <StatusBadge status={issue.status as AppIssueStatus} />
              </HoverPrefetchLink>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
