"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { ActionCountTile } from "@/components/action-count-tile";
import { StatusBadge } from "@/components/status-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLocale, useT } from "@/i18n/locale-provider";
import { statusLabel } from "@/i18n/labels";
import { ISSUE_STATUSES, type AppIssueStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type DashboardRecentIssue = {
  id: string;
  code: string;
  title: string;
  status: string;
  updatedAt: string | Date;
  createdBy: { name: string };
  assignee: { name: string } | null;
};

export function DashboardLoadingFallback() {
  const t = useT();
  return <PageLoading label={t("dashboard.loading")} rows={4} />;
}

export function DashboardClient({
  statusCounts,
  total,
  openUnassigned,
  assignedToMe,
  createdByMe,
  recent,
  userRole,
}: {
  statusCounts: Record<string, number>;
  total: number;
  openUnassigned: number;
  assignedToMe: number;
  createdByMe: number;
  recent: DashboardRecentIssue[];
  userRole: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const isQa = userRole === "QA";
  const isPm = userRole === "PM";
  const featured =
    openUnassigned > 0
      ? "unassigned"
      : isQa
        ? createdByMe > 0
          ? "mine"
          : null
        : !isPm && assignedToMe > 0
          ? "assigned"
          : null;

  const statusTiles = ISSUE_STATUSES.map((status) => ({
    label: statusLabel(status.value, t),
    value: statusCounts[status.value] ?? 0,
    href: `/issues?status=${status.value}`,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-[var(--ink)]">
            {t("dashboard.title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("dashboard.subtitle")}
          </p>
        </div>
        {isQa ? (
          <Link
            href="/issues/new"
            prefetch
            className={cn(buttonVariants({ size: "sm" }), "w-full sm:w-auto")}
          >
            {t("dashboard.newIssue")}
          </Link>
        ) : null}
      </div>

      {total === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.empty")}</CardTitle>
            {isQa ? (
              <div className="pt-2">
                <Link
                  href="/issues/new"
                  prefetch
                  className={cn(buttonVariants())}
                >
                  {t("dashboard.newIssue")}
                </Link>
              </div>
            ) : (
              <CardDescription>
                {t("dashboard.nextActionsHint")}
              </CardDescription>
            )}
          </CardHeader>
        </Card>
      ) : (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t("dashboard.nextActions")}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
            <ActionCountTile
              label={t("dashboard.unassignedQueue")}
              value={openUnassigned}
              href="/issues?status=OPEN"
              hint={t("dashboard.unassignedHint")}
              featured={featured === "unassigned"}
            />
            {isQa ? (
              <ActionCountTile
                label={t("dashboard.myReports")}
                value={createdByMe}
                href="/issues?scope=mine"
                featured={featured === "mine"}
              />
            ) : isPm ? (
              <ActionCountTile
                label={t("dashboard.allIssues")}
                value={total}
                href="/issues?all=1"
                hint={t("dashboard.allIssuesHint")}
              />
            ) : (
              <ActionCountTile
                label={t("dashboard.assignedToMe")}
                value={assignedToMe}
                href="/issues?scope=assigned"
                hint={t("dashboard.assignedHint")}
                featured={featured === "assigned"}
              />
            )}
          </div>
        </section>
      )}

      {total > 0 ? (
        <details className="group rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-[var(--ink)] outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 sm:px-5 [&::-webkit-details-marker]:hidden">
            {t("dashboard.moreStats")}
          </summary>
          <div className="space-y-3 border-t border-[var(--border)] px-4 py-4 sm:px-5 sm:py-5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {t("dashboard.workflow")}
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t("dashboard.workflowHint")}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
              {statusTiles.map((tile) => (
                <ActionCountTile
                  key={tile.href}
                  label={tile.label}
                  value={tile.value}
                  href={tile.href}
                  quiet
                />
              ))}
            </div>
          </div>
        </details>
      ) : null}

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <CardTitle>{t("dashboard.recentTitle")}</CardTitle>
          <CardDescription>{t("dashboard.recentSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 p-4 pt-0 sm:space-y-3 sm:p-5 sm:pt-0">
          {recent.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              {t("dashboard.emptyQueue")}
            </p>
          ) : (
            recent.map((issue) => (
              <HoverPrefetchLink
                key={issue.id}
                href={`/issues/${issue.id}`}
                className="flex min-w-0 flex-col gap-2 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium text-[var(--ink)]">
                    <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                      {issue.code}
                    </span>
                    {issue.title}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {issue.createdBy.name}
                    {issue.assignee
                      ? ` → ${issue.assignee.name}`
                      : ` · ${t("common.unassigned")}`}{" "}
                    ·{" "}
                    {formatDistanceToNow(new Date(issue.updatedAt), {
                      addSuffix: true,
                      locale: dateLocale,
                    })}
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
