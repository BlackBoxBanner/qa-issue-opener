"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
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
import { useLocale, useT } from "@/i18n/locale-provider";
import { statusLabel } from "@/i18n/labels";
import { ISSUE_STATUSES, type AppIssueStatus } from "@/lib/types";

export type DashboardRecentIssue = {
  id: string;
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

  const statusTiles = ISSUE_STATUSES.map((status) => ({
    label: statusLabel(status.value, t),
    value: statusCounts[status.value] ?? 0,
    href: `/issues?status=${status.value}`,
  }));

  const summaryTiles = [
    {
      label: t("dashboard.totalIssues"),
      value: total,
      href: "/issues",
    },
    {
      label: t("dashboard.unassignedQueue"),
      value: openUnassigned,
      href: "/issues?status=OPEN",
    },
    userRole === "QA"
      ? {
          label: t("dashboard.myReports"),
          value: createdByMe,
          href: "/issues?scope=mine",
        }
      : {
          label: t("dashboard.assignedToMe"),
          value: assignedToMe,
          href: "/issues?scope=assigned",
        },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[var(--ink)] sm:text-2xl">
            {t("dashboard.title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("dashboard.subtitle")}
          </p>
        </div>
        {userRole === "QA" && (
          <Link
            href="/issues/new"
            prefetch
            className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] sm:w-auto"
          >
            {t("dashboard.newIssue")}
          </Link>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("dashboard.workflow")}
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
          {statusTiles.map((tile) => (
            <HoverPrefetchLink
              key={tile.href}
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
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("dashboard.summary")}
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          {summaryTiles.map((tile) => (
            <HoverPrefetchLink
              key={tile.href + tile.label}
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
          <CardTitle>{t("dashboard.recentTitle")}</CardTitle>
          <CardDescription>{t("dashboard.recentSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 p-4 pt-0 sm:space-y-3 sm:p-5 sm:pt-0">
          {recent.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">{t("dashboard.empty")}</p>
          ) : (
            recent.map((issue) => (
              <HoverPrefetchLink
                key={issue.id}
                href={`/issues/${issue.id}`}
                className="flex min-w-0 flex-col gap-2 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium text-[var(--ink)]">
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
