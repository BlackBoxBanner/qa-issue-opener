"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { ActionCountTile, BorderedGrid } from "@/components/action-count-tile";
import { StatusBadge } from "@/components/status-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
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

const STATUS_ACCENT: Record<AppIssueStatus, string> = {
  OPEN: "#87909e",
  IN_PROGRESS: "#7b68ee",
  DEPLOY_PENDING: "#fdab3d",
  READY_TO_SHIP: "#579bfc",
  SENT_BACK_TO_QA: "#f5c542",
  RESOLVED: "#2ecd6f",
  CLOSED: "#64748b",
  REOPENED: "#e8384f",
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
  overdueAssignedToMe,
  overdueWorkspace,
  recent,
  userRole,
}: {
  statusCounts: Record<string, number>;
  total: number;
  openUnassigned: number;
  assignedToMe: number;
  createdByMe: number;
  overdueAssignedToMe: number;
  overdueWorkspace: number;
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
    accentDot: STATUS_ACCENT[status.value],
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("dashboard.title")}
        description={t("dashboard.subtitle")}
        actions={
          isQa ? (
            <Link
              href="/issues/new"
              prefetch
              className={cn(buttonVariants(), "w-full sm:w-auto")}
            >
              {t("dashboard.newIssue")}
            </Link>
          ) : null
        }
      />

      {total === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{t("dashboard.empty")}</CardTitle>
            {isQa ? (
              <div className="pt-3">
                <Link
                  href="/issues/new"
                  prefetch
                  className={cn(buttonVariants())}
                >
                  {t("dashboard.newIssue")}
                </Link>
              </div>
            ) : (
              <p className="text-sm text-[var(--muted)]">
                {t("dashboard.nextActionsHint")}
              </p>
            )}
          </CardHeader>
        </Card>
      ) : (
        <section className="space-y-4">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">
            {t("dashboard.nextActions")}
          </h2>
          <BorderedGrid columns={3}>
            <ActionCountTile
              label={t("dashboard.unassignedQueue")}
              value={openUnassigned}
              href="/issues?assignee=unassigned"
              hint={t("dashboard.unassignedHint")}
              featured={featured === "unassigned"}
              accentDot="#e8384f"
            />
            {isQa ? (
              <ActionCountTile
                label={t("dashboard.myReports")}
                value={createdByMe}
                href="/issues?scope=mine"
                featured={featured === "mine"}
                accentDot="#2ecd6f"
              />
            ) : isPm ? (
              <ActionCountTile
                label={t("dashboard.allIssues")}
                value={total}
                href="/issues?all=1"
                hint={t("dashboard.allIssuesHint")}
                accentDot="#7b68ee"
              />
            ) : (
              <ActionCountTile
                label={t("dashboard.assignedToMe")}
                value={assignedToMe}
                href="/issues?scope=assigned&sort=due"
                hint={t("dashboard.assignedHint")}
                featured={featured === "assigned"}
                accentDot="#579bfc"
              />
            )}
            {!isQa && !isPm && overdueAssignedToMe > 0 ? (
              <ActionCountTile
                label={t("dashboard.overdueAssigned")}
                value={overdueAssignedToMe}
                href="/issues?scope=assigned&due=overdue&sort=due"
                hint={t("dashboard.overdueAssignedHint")}
                accentDot="#e8384f"
              />
            ) : null}
            {isPm && overdueWorkspace > 0 ? (
              <ActionCountTile
                label={t("dashboard.overdueWorkspace")}
                value={overdueWorkspace}
                href="/issues?due=overdue&sort=due"
                hint={t("dashboard.overdueWorkspaceHint")}
                accentDot="#e8384f"
              />
            ) : null}
            {statusTiles.map((tile) => (
              <ActionCountTile
                key={tile.href}
                label={tile.label}
                value={tile.value}
                href={tile.href}
                quiet
                accentDot={tile.accentDot}
              />
            ))}
          </BorderedGrid>
        </section>
      )}

      {total > 0 ? (
        <section className="space-y-4">
          <div>
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              {t("dashboard.recentTitle")}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              {t("dashboard.recentSubtitle")}
            </p>
          </div>
          <div className="-mx-3 overflow-hidden border border-[var(--border)] sm:-mx-5 lg:-mx-6">
            {recent.length === 0 ? (
              <p className="p-5 text-sm text-[var(--muted)]">
                {t("dashboard.emptyQueue")}
              </p>
            ) : (
              recent.map((issue) => (
                <HoverPrefetchLink
                  key={issue.id}
                  href={`/issues/${issue.id}`}
                  className="flex min-w-0 flex-col gap-2 border-b border-[var(--border)] px-4 py-4 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)] sm:flex-row sm:items-start sm:justify-between sm:px-5"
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
          </div>
        </section>
      ) : null}
    </div>
  );
}
