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
import {
  ISSUE_STATUSES,
  type AppIssueStatus,
} from "@/lib/types";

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

  const statusTiles = ISSUE_STATUSES.map((status) => ({
    label: status.label,
    value: statusCounts[status.value] ?? 0,
    href: `/issues?status=${status.value}`,
  }));

  const summaryTiles = [
    {
      label: "Total issues",
      value: total,
      href: "/issues",
    },
    {
      label: "Unassigned queue",
      value: openUnassigned,
      href: "/issues?status=OPEN",
    },
    user.role === "QA"
      ? {
          label: "My reports",
          value: createdByMe,
          href: "/issues?scope=mine",
        }
      : {
          label: "Assigned to me",
          value: assignedToMe,
          href: "/issues?scope=assigned",
        },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[var(--ink)] sm:text-2xl">
            Status report
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Live counts for each workflow status. Tap a tile to filter.
          </p>
        </div>
        {user.role === "QA" && (
          <Link
            href="/issues/new"
            prefetch
            className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] sm:w-auto"
          >
            New issue
          </Link>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">Workflow</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-7">
          {statusTiles.map((tile) => (
            <HoverPrefetchLink
              key={tile.label}
              href={tile.href}
              className="block h-full min-w-0"
            >
              <Card className="h-full transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--hover)]">
                <CardHeader className="gap-1 p-3 pb-3 sm:p-4">
                  <CardDescription className="truncate text-[11px] sm:text-xs">
                    {tile.label}
                  </CardDescription>
                  <CardTitle className="text-2xl tabular-nums sm:text-3xl">
                    {tile.value}
                  </CardTitle>
                </CardHeader>
              </Card>
            </HoverPrefetchLink>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">Summary</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          {summaryTiles.map((tile) => (
            <HoverPrefetchLink
              key={tile.label}
              href={tile.href}
              className="block h-full min-w-0"
            >
              <Card className="h-full transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--hover)]">
                <CardHeader className="gap-1 p-3 pb-3 sm:p-4">
                  <CardDescription className="truncate text-[11px] sm:text-xs">
                    {tile.label}
                  </CardDescription>
                  <CardTitle className="text-2xl tabular-nums sm:text-3xl">
                    {tile.value}
                  </CardTitle>
                </CardHeader>
              </Card>
            </HoverPrefetchLink>
          ))}
        </div>
      </section>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <CardTitle>Recent issues</CardTitle>
          <CardDescription>Latest updates across the board</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 p-4 pt-0 sm:space-y-3 sm:p-5 sm:pt-0">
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
                  <p className="truncate font-medium text-[var(--ink)]">
                    {issue.title}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {issue.createdBy.name}
                    {issue.assignee
                      ? ` → ${issue.assignee.name}`
                      : " · unassigned"}{" "}
                    ·{" "}
                    {formatDistanceToNow(issue.updatedAt, { addSuffix: true })}
                  </p>
                </div>
                <div className="shrink-0 self-start sm:self-auto">
                  <StatusBadge status={issue.status as AppIssueStatus} />
                </div>
              </HoverPrefetchLink>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
