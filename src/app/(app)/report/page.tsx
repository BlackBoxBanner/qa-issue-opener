import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { auth } from "@/auth";
import { getQaReportStats } from "@/lib/qa-report-stats";
import { PageLoading } from "@/components/page-loading";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ISSUE_SCOPES,
  ISSUE_STATUSES,
  formatScopeLabel,
  type AppIssueStatus,
} from "@/lib/types";

function pct(value: number) {
  return `${Math.round(value * 100)}%`;
}

function StatTile({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
}) {
  const body = (
    <Card className="h-full transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--hover)]">
      <CardHeader className="gap-1 p-3 pb-3 sm:p-4">
        <CardDescription className="text-[11px] sm:text-xs">{label}</CardDescription>
        <CardTitle className="text-2xl tabular-nums sm:text-3xl">{value}</CardTitle>
        {hint ? <p className="text-xs text-[var(--muted)]">{hint}</p> : null}
      </CardHeader>
    </Card>
  );
  if (!href) return body;
  return (
    <HoverPrefetchLink href={href} className="block h-full min-w-0">
      {body}
    </HoverPrefetchLink>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading QA report" rows={6} />}>
      <ReportContent />
    </Suspense>
  );
}

async function ReportContent() {
  const session = await auth();
  const user = session!.user;
  if (user.role !== "QA") {
    redirect("/dashboard");
  }

  const reportUserId = user.id;
  const report = await getQaReportStats(reportUserId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[var(--ink)] sm:text-2xl">
            QA report
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Full statistics for issues you reported. Updated{" "}
            {formatDistanceToNow(new Date(report.generatedAt), {
              addSuffix: true,
            })}
            .
          </p>
        </div>
        <Link
          href="/issues/new"
          prefetch
          className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] sm:w-auto"
        >
          New issue
        </Link>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">Overview</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          <StatTile
            label="Reported"
            value={report.totals.reported}
            href="/issues?scope=mine"
          />
          <StatTile
            label="In pipeline"
            value={report.totals.inPipeline}
            hint="Not resolved or cancelled"
          />
          <StatTile
            label="Ready to verify"
            value={report.totals.waitingVerification}
            href="/issues?scope=mine&status=READY_TO_SHIP"
            hint="Waiting on QA"
          />
          <StatTile label="Resolved" value={report.totals.resolved} />
          <StatTile label="Cancelled" value={report.totals.cancelled} />
          <StatTile label="Re-opened" value={report.totals.reopened} />
          <StatTile
            label="Resolve rate"
            value={pct(report.rates.resolveRate)}
            hint="Of resolved + cancelled"
          />
          <StatTile
            label="Re-open rate"
            value={pct(report.rates.reopenRate)}
            hint="Of all your reports"
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          Quality of reports
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <StatTile
            label="With media"
            value={`${report.totals.withMedia}/${report.totals.reported}`}
            hint={pct(report.rates.mediaCoverage)}
          />
          <StatTile
            label="With how-to-recreate"
            value={`${report.totals.withReproductionSteps}/${report.totals.reported}`}
            hint={pct(report.rates.reproductionCoverage)}
          />
          <StatTile
            label="Cancel rate"
            value={pct(report.rates.cancelRate)}
            hint="Of resolved + cancelled"
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">Throughput</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile label="Created · 7d" value={report.throughput.createdLast7Days} />
          <StatTile
            label="Created · 30d"
            value={report.throughput.createdLast30Days}
          />
          <StatTile
            label="Resolved · 7d"
            value={report.throughput.resolvedLast7Days}
          />
          <StatTile
            label="Resolved · 30d"
            value={report.throughput.resolvedLast30Days}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Status breakdown</CardTitle>
            <CardDescription>Your reports by workflow status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {ISSUE_STATUSES.map((status) => {
              const count = report.statusCounts[status.value];
              const share = report.totals.reported
                ? count / report.totals.reported
                : 0;
              return (
                <HoverPrefetchLink
                  key={status.value}
                  href={`/issues?scope=mine&status=${status.value}`}
                  className="block rounded-lg border border-[var(--border)] px-3 py-2 transition-colors hover:bg-[var(--hover)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--ink)]">
                        {status.label}
                      </p>
                      <p className="truncate text-xs text-[var(--muted)]">
                        {status.description}
                      </p>
                    </div>
                    <p className="text-lg font-semibold tabular-nums text-[var(--ink)]">
                      {count}
                    </p>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--primary)]"
                      style={{ width: `${Math.max(share * 100, count ? 4 : 0)}%` }}
                    />
                  </div>
                </HoverPrefetchLink>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scope breakdown</CardTitle>
            <CardDescription>Where your bugs are concentrated</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {ISSUE_SCOPES.map((scope) => {
              const count = report.scopeCounts[scope.value];
              const share = report.totals.reported
                ? count / report.totals.reported
                : 0;
              return (
                <HoverPrefetchLink
                  key={scope.value}
                  href={`/issues?scope=mine&area=${scope.value}`}
                  className="block rounded-lg border border-[var(--border)] px-3 py-2 transition-colors hover:bg-[var(--hover)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--ink)]">
                        {scope.label}
                      </p>
                      <p className="truncate text-xs text-[var(--muted)]">
                        {scope.description}
                      </p>
                    </div>
                    <p className="text-lg font-semibold tabular-nums text-[var(--ink)]">
                      {count}
                    </p>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(share * 100, count ? 4 : 0)}%` }}
                    />
                  </div>
                </HoverPrefetchLink>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">Aging backlog</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile
            label="Open > 3 days"
            value={report.aging.over3Days}
          />
          <StatTile label="Open > 7 days" value={report.aging.over7Days} />
          <StatTile label="Open > 14 days" value={report.aging.over14Days} />
          <StatTile
            label="Avg open age"
            value={`${report.aging.avgOpenAgeDays}d`}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Needs your attention</CardTitle>
            <CardDescription>
              Verify, follow up, or check unassigned reports
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {report.attention.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                Nothing urgent on your reports right now.
              </p>
            ) : (
              report.attention.map((item) => (
                <HoverPrefetchLink
                  key={`${item.id}-${item.reason}`}
                  href={`/issues/${item.id}`}
                  className="flex flex-col gap-2 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[var(--muted)]">{item.reason}</p>
                  </div>
                  <StatusBadge status={item.status} />
                </HoverPrefetchLink>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Oldest open reports</CardTitle>
            <CardDescription>Still in the pipeline</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {report.oldestOpen.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No open reports.</p>
            ) : (
              report.oldestOpen.map((item) => (
                <HoverPrefetchLink
                  key={item.id}
                  href={`/issues/${item.id}`}
                  className="flex flex-col gap-2 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate font-medium text-[var(--ink)]">
                      {item.title}
                    </p>
                    <span className="shrink-0 text-xs tabular-nums text-[var(--muted)]">
                      {item.ageDays}d
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={item.status} />
                    <ScopeBadge scope={item.scope} />
                    <span className="text-xs text-[var(--muted)]">
                      {item.assignee ?? "Unassigned"}
                    </span>
                  </div>
                </HoverPrefetchLink>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recently resolved</CardTitle>
          <CardDescription>Your reports verified as fixed</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {report.recentResolved.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No resolved reports yet.
            </p>
          ) : (
            report.recentResolved.map((item) => (
              <HoverPrefetchLink
                key={`${item.id}-${item.resolvedAt}`}
                href={`/issues/${item.id}`}
                className="flex flex-col gap-1 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--ink)]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {formatScopeLabel(item.scope)} · resolved{" "}
                    {formatDistanceToNow(new Date(item.resolvedAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
                <StatusBadge status={"RESOLVED" as AppIssueStatus} />
              </HoverPrefetchLink>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
