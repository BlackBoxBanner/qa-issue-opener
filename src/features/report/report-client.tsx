"use client";

import type { ReactNode } from "react";
import { format, formatDistanceToNow, subMilliseconds } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { ActionCountTile } from "@/components/action-count-tile";
import { PageLoading } from "@/components/page-loading";
import { PlanningBadge } from "@/components/planning-badge";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLocale, useT } from "@/i18n/locale-provider";
import {
  localizedIssueScopes,
  localizedIssueStatuses,
  scopeLabel,
} from "@/i18n/labels";
import { visibleTaskTitle } from "@/lib/create-task";
import { backlogPlanningState } from "@/lib/backlog-progress";
import { backlogStatusHref } from "@/lib/backlog-list-where";
import type { QaReportStats } from "@/lib/qa-report-stats";
import type { QaInboxTaskRow } from "@/lib/services/effort-reports";

function pct(value: number) {
  return `${Math.round(value * 100)}%`;
}

/** Asia/Bangkok calendar day as a local Date so format() is TZ-stable on SSR. */
function bangkokCalendarDate(iso: string): Date {
  const shifted = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000);
  return new Date(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    12,
    0,
    0,
  );
}

function localizeAttentionReason(
  reason: string,
  t: (key: string) => string,
  workspace = false,
) {
  switch (reason) {
    case "waiting_verification":
    case "Waiting for your verification":
      return t(
        workspace
          ? "progress.attentionWaitingVerification"
          : "report.attentionWaitingVerification",
      );
    case "reopened":
    case "Re-opened — confirm next steps with developer":
      return t(
        workspace ? "progress.attentionReopened" : "report.attentionReopened",
      );
    case "unassigned":
    case "Still unassigned in backlog":
      return t("report.attentionUnassigned");
    default:
      return reason;
  }
}

function ReportStatusScopeBreakdown({
  report,
  isWorkspace,
  statuses,
  scopes,
  workHref,
  t,
}: {
  report: QaReportStats;
  isWorkspace: boolean;
  statuses: ReturnType<typeof localizedIssueStatuses>;
  scopes: ReturnType<typeof localizedIssueScopes>;
  workHref: (params?: string) => string;
  t: (key: string) => string;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{t("report.statusBreakdown")}</CardTitle>
          <CardDescription>
            {t(
              isWorkspace
                ? "progress.statusBreakdownHint"
                : "report.statusBreakdownHint",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {statuses.map((status) => {
            const count = report.statusCounts[status.value];
            const share = report.totals.reported
              ? count / report.totals.reported
              : 0;
            return (
              <HoverPrefetchLink
                key={status.value}
                href={
                  isWorkspace
                    ? workHref(`status=${status.value}`)
                    : backlogStatusHref(status.value)
                }
                className="block min-w-0 border-b border-[var(--border)] px-1 py-2 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)]"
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
                  <p className="text-[13px] font-semibold tabular-nums text-[var(--ink)]">
                    {count}
                  </p>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--primary)]"
                    style={{
                      width: `${Math.max(share * 100, count ? 4 : 0)}%`,
                    }}
                  />
                </div>
              </HoverPrefetchLink>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("report.scopeBreakdown")}</CardTitle>
          <CardDescription>
            {t(
              isWorkspace
                ? "progress.scopeBreakdownHint"
                : "report.scopeBreakdownHint",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {scopes.map((scope) => {
            const count = report.scopeCounts[scope.value];
            const share = report.totals.reported
              ? count / report.totals.reported
              : 0;
            return (
              <HoverPrefetchLink
                key={scope.value}
                href={isWorkspace ? workHref() : "/backlog"}
                className="block min-w-0 border-b border-[var(--border)] px-1 py-2 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)]"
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
                  <p className="text-[13px] font-semibold tabular-nums text-[var(--ink)]">
                    {count}
                  </p>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--muted)]"
                    style={{
                      width: `${Math.max(share * 100, count ? 4 : 0)}%`,
                    }}
                  />
                </div>
              </HoverPrefetchLink>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

export function ReportLoadingFallback({
  variant = "qa",
}: {
  variant?: "qa" | "workspace";
}) {
  const t = useT();
  return (
    <PageLoading
      label={t(variant === "workspace" ? "progress.loading" : "report.loading")}
      rows={6}
    />
  );
}

function progressHref(
  params:
    | {
        project?: string | null;
        sprint?: string | null;
        release?: string | null;
      }
    | undefined,
  week?: string | null,
) {
  const sp = new URLSearchParams();
  if (params?.project) sp.set("project", params.project);
  if (params?.sprint) sp.set("sprint", params.sprint);
  if (params?.release) sp.set("release", params.release);
  if (week) sp.set("week", week);
  const query = sp.toString();
  return query ? `/progress?${query}` : "/progress";
}

function QaNeedsTestingSection({
  tasks,
  t,
  dateLocale,
}: {
  tasks: QaInboxTaskRow[];
  t: (key: string, values?: Record<string, string | number>) => string;
  dateLocale: typeof enUS;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-[13px] font-semibold text-[var(--ink)]">
          {t("report.needsTestingTitle")}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          {t("report.needsTestingHint")}
        </p>
      </div>
      <Card>
        <CardContent className="pt-4">
          {tasks.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              {t("report.needsTestingEmpty")}
            </p>
          ) : (
            tasks.map((task) => (
              <HoverPrefetchLink
                key={task.id}
                href={`/tasks/${task.id}`}
                className="flex min-w-0 flex-col gap-1.5 border-b border-[var(--border)] py-2.5 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium text-[var(--ink)]">
                    <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                      {task.code}
                    </span>
                    {visibleTaskTitle(
                      task.title,
                      task.backlogItem.title,
                      t("tasks.entityLabel"),
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {t("tasks.parentBanner")}: {task.backlogItem.code}{" "}
                    {task.backlogItem.title} · {task.sprint.name} ·{" "}
                    {task.owner?.name ?? t("common.unassigned")} ·{" "}
                    {formatDistanceToNow(new Date(task.updatedAt), {
                      addSuffix: true,
                      locale: dateLocale,
                    })}
                  </p>
                </div>
                <div className="shrink-0">
                  <StatusBadge status={task.status} kind="task" />
                </div>
              </HoverPrefetchLink>
            ))
          )}
        </CardContent>
      </Card>
    </section>
  );
}

export function ReportClient({
  report,
  variant = "qa",
  progressParams,
  qaEffort,
  afterHeader,
  qaInboxTasks = [],
  taskIdByBacklogItemId = {},
}: {
  report: QaReportStats;
  variant?: "qa" | "workspace";
  progressParams?: {
    project?: string | null;
    sprint?: string | null;
    release?: string | null;
  };
  afterHeader?: ReactNode;
  qaInboxTasks?: QaInboxTaskRow[];
  taskIdByBacklogItemId?: Record<string, string>;
  qaEffort?: {
    totalMinutes: number;
    totalHours: number;
    taskCount: number;
    tasks: Array<{
      taskId: string;
      code: string;
      title: string;
      minutes: number;
      hours: number;
    }>;
  };
}) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const statuses = localizedIssueStatuses(t);
  const scopes = localizedIssueScopes(t);
  const empty = report.totals.reported === 0;
  const isWorkspace = variant === "workspace";
  const workHref = (params?: string) =>
    params ? `/backlog?${params}` : "/backlog";
  const featured =
    report.totals.waitingVerification > 0
      ? "verify"
      : report.totals.reopened > 0
        ? "reopened"
        : report.totals.inPipeline > 0
          ? "pipeline"
          : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t(isWorkspace ? "progress.title" : "report.title")}
        description={t(isWorkspace ? "progress.subtitle" : "report.subtitle", {
          when: formatDistanceToNow(new Date(report.generatedAt), {
            addSuffix: true,
            locale: dateLocale,
          }),
        })}
        actions={
          !isWorkspace ? (
            <Link
              href="/issues/new"
              prefetch
              className={cn(buttonVariants(), "w-full sm:w-auto")}
            >
              {t("report.newIssue")}
            </Link>
          ) : null
        }
      />

      {afterHeader}

      {!isWorkspace ? (
        <QaNeedsTestingSection
          tasks={qaInboxTasks}
          t={t}
          dateLocale={dateLocale}
        />
      ) : null}

      {empty ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {t(isWorkspace ? "progress.emptyHome" : "report.emptyHome")}
            </CardTitle>
            {!isWorkspace ? (
              <div className="pt-2">
                <Link
                  href="/issues/new"
                  prefetch
                  className={cn(buttonVariants())}
                >
                  {t("report.newIssue")}
                </Link>
              </div>
            ) : null}
          </CardHeader>
        </Card>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t(isWorkspace ? "progress.nextActions" : "report.nextActions")}
            </h2>
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <ActionCountTile
                label={t("report.readyToVerify")}
                value={report.totals.waitingVerification}
                href={
                  isWorkspace
                    ? workHref("status=READY_TO_SHIP")
                    : backlogStatusHref("READY_TO_SHIP")
                }
                hint={t(
                  isWorkspace
                    ? "progress.readyToVerifyHint"
                    : "report.readyToVerifyHint",
                )}
                featured={featured === "verify"}
              />
              <ActionCountTile
                label={t("report.reopened")}
                value={report.totals.reopened}
                href={
                  isWorkspace
                    ? workHref("status=REOPENED")
                    : backlogStatusHref("REOPENED")
                }
                featured={featured === "reopened"}
              />
              <ActionCountTile
                label={t("report.inPipeline")}
                value={report.totals.inPipeline}
                href={isWorkspace ? workHref() : "/backlog"}
                hint={t("report.inPipelineHint")}
                featured={featured === "pipeline"}
              />
            </div>
          </section>

          <Card>
            <CardHeader>
              <CardTitle>
                {t(
                  isWorkspace
                    ? "progress.attentionTitle"
                    : "report.attentionTitle",
                )}
              </CardTitle>
              <CardDescription>
                {t(
                  isWorkspace
                    ? "progress.attentionSubtitle"
                    : "report.attentionSubtitle",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {report.attention.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  {t(
                    isWorkspace
                      ? "progress.attentionEmpty"
                      : "report.attentionEmpty",
                  )}
                </p>
              ) : (
                report.attention.map((item) => (
                  <HoverPrefetchLink
                    key={`${item.id}-${item.reason}`}
                    href={
                      taskIdByBacklogItemId[item.id]
                        ? `/tasks/${taskIdByBacklogItemId[item.id]}`
                        : `/backlog/${item.id}`
                    }
                    className="flex min-w-0 flex-col gap-1.5 border-b border-[var(--border)] py-2.5 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)] sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium text-[var(--ink)]">
                        <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                          {item.code}
                        </span>
                        {item.title}
                      </p>
                      <p className="mt-0.5 break-words text-xs text-[var(--muted)]">
                        {localizeAttentionReason(item.reason, t, isWorkspace)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <PlanningBadge
                        state={backlogPlanningState({
                          sprintId: item.sprintId,
                          sprintCompletedId: item.sprintCompletedId,
                          taskStatuses: item.taskStatuses ?? [],
                          status: item.status,
                        })}
                      />
                    </div>
                  </HoverPrefetchLink>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}

      {qaEffort ? (
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("report.qaEffortTitle")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              {t("report.qaEffortHint")}
            </p>
          </div>
          <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <ActionCountTile
              label={t("report.qaEffortTotal")}
              value={t("progress.effortMinutes", {
                minutes: qaEffort.totalMinutes,
              })}
              quiet
            />
            <ActionCountTile
              label={t("report.qaEffortTasks")}
              value={qaEffort.taskCount}
              quiet
            />
          </div>
          {qaEffort.tasks.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              {t("report.qaEffortEmpty")}
            </p>
          ) : (
            <Card>
              <CardContent className="pt-4">
                {qaEffort.tasks.map((item) => (
                  <HoverPrefetchLink
                    key={item.taskId}
                    href={`/tasks/${item.taskId}`}
                    className="flex min-w-0 items-start justify-between gap-3 border-b border-[var(--border)] py-2.5 last:border-b-0 hover:bg-[var(--grid-hover)]"
                  >
                    <p className="min-w-0 flex-1 break-words font-medium text-[var(--ink)]">
                      <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                        {item.code}
                      </span>
                      {item.title}
                    </p>
                    <span className="shrink-0 text-xs tabular-nums text-[var(--muted)]">
                      {t("progress.effortMinutes", { minutes: item.minutes })}
                    </span>
                  </HoverPrefetchLink>
                ))}
              </CardContent>
            </Card>
          )}
        </section>
      ) : null}

      {isWorkspace ? (
        <ReportStatusScopeBreakdown
          report={report}
          isWorkspace={isWorkspace}
          statuses={statuses}
          scopes={scopes}
          workHref={workHref}
          t={t}
        />
      ) : null}

      <details className="group rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)]">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-[var(--ink)] outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 sm:px-5 [&::-webkit-details-marker]:hidden">
          {t("report.moreStats")}
        </summary>
        <div className="space-y-6 border-t border-[var(--border)] px-4 py-4 sm:px-5 sm:py-5">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("report.overview")}
            </h2>
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              <ActionCountTile
                label={t("report.reported")}
                value={report.totals.reported}
                href={isWorkspace ? workHref() : "/backlog"}
                quiet
              />
              <ActionCountTile
                label={t("report.resolved")}
                value={report.totals.resolved}
                quiet
              />
              <ActionCountTile
                label={t("report.cancelled")}
                value={report.totals.cancelled}
                quiet
              />
              <ActionCountTile
                label={t("report.resolveRate")}
                value={pct(report.rates.resolveRate)}
                hint={t("report.resolveRateHint")}
                quiet
              />
              <ActionCountTile
                label={t("report.reopenRate")}
                value={pct(report.rates.reopenRate)}
                hint={t(
                  isWorkspace
                    ? "progress.reopenRateHint"
                    : "report.reopenRateHint",
                )}
                quiet
              />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("report.qualityTitle")}
            </h2>
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <ActionCountTile
                label={t("report.withMedia")}
                value={`${report.totals.withMedia}/${report.totals.reported}`}
                hint={pct(report.rates.mediaCoverage)}
                quiet
              />
              <ActionCountTile
                label={t("report.withHowToRecreate")}
                value={`${report.totals.withReproductionSteps}/${report.totals.reported}`}
                hint={pct(report.rates.reproductionCoverage)}
                quiet
              />
              <ActionCountTile
                label={t("report.cancelRate")}
                value={pct(report.rates.cancelRate)}
                hint={t("report.cancelRateHint")}
                quiet
              />
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  {t("report.throughput")}
                </h2>
                {isWorkspace &&
                report.throughput.weekStart &&
                report.throughput.weekEnd ? (
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {t("progress.weekRange", {
                      start: format(
                        bangkokCalendarDate(report.throughput.weekStart),
                        "EEE d MMM",
                        { locale: dateLocale },
                      ),
                      end: format(
                        bangkokCalendarDate(
                          subMilliseconds(
                            new Date(report.throughput.weekEnd),
                            1,
                          ).toISOString(),
                        ),
                        "EEE d MMM",
                        { locale: dateLocale },
                      ),
                    })}
                    {report.throughput.isCurrentWeek
                      ? ` · ${t("progress.thisWeek")}`
                      : null}
                  </p>
                ) : null}
              </div>
              {isWorkspace ? (
                <div className="flex flex-wrap gap-2">
                  {report.throughput.previousWeek ? (
                    <Link
                      href={progressHref(
                        progressParams,
                        report.throughput.previousWeek,
                      )}
                      prefetch
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                      )}
                    >
                      {t("progress.previousWeek")}
                    </Link>
                  ) : null}
                  {!report.throughput.isCurrentWeek ? (
                    <Link
                      href={progressHref(progressParams)}
                      prefetch
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                      )}
                    >
                      {t("progress.thisWeek")}
                    </Link>
                  ) : null}
                  {report.throughput.nextWeek ? (
                    <Link
                      href={progressHref(
                        progressParams,
                        report.throughput.nextWeek,
                      )}
                      prefetch
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                      )}
                    >
                      {t("progress.nextWeek")}
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
            {isWorkspace ? (
              <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                <ActionCountTile
                  label={t("progress.createdThisWeek")}
                  value={report.throughput.createdThisWeek ?? 0}
                  quiet
                />
                <ActionCountTile
                  label={t("progress.resolvedThisWeek")}
                  value={report.throughput.resolvedThisWeek ?? 0}
                  quiet
                />
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <ActionCountTile
                  label={t("report.created7d")}
                  value={report.throughput.createdLast7Days}
                  quiet
                />
                <ActionCountTile
                  label={t("report.created30d")}
                  value={report.throughput.createdLast30Days}
                  quiet
                />
                <ActionCountTile
                  label={t("report.resolved7d")}
                  value={report.throughput.resolvedLast7Days}
                  quiet
                />
                <ActionCountTile
                  label={t("report.resolved30d")}
                  value={report.throughput.resolvedLast30Days}
                  quiet
                />
              </div>
            )}
          </section>

          {!isWorkspace ? (
            <ReportStatusScopeBreakdown
              report={report}
              isWorkspace={isWorkspace}
              statuses={statuses}
              scopes={scopes}
              workHref={workHref}
              t={t}
            />
          ) : null}

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("report.agingBacklog")}
            </h2>
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <ActionCountTile
                label={t("report.openOver3Days")}
                value={report.aging.over3Days}
                quiet
              />
              <ActionCountTile
                label={t("report.openOver7Days")}
                value={report.aging.over7Days}
                quiet
              />
              <ActionCountTile
                label={t("report.openOver14Days")}
                value={report.aging.over14Days}
                quiet
              />
              <ActionCountTile
                label={t("report.avgOpenAge")}
                value={t("common.ageDays", {
                  days: report.aging.avgOpenAgeDays,
                })}
                quiet
              />
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>
                  {t(
                    isWorkspace ? "progress.oldestTitle" : "report.oldestTitle",
                  )}
                </CardTitle>
                <CardDescription>{t("report.oldestSubtitle")}</CardDescription>
              </CardHeader>
              <CardContent>
                {report.oldestOpen.length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">
                    {t("report.oldestEmpty")}
                  </p>
                ) : (
                  report.oldestOpen.map((item) => (
                    <HoverPrefetchLink
                      key={item.id}
                      href={`/backlog/${item.id}`}
                      className="flex min-w-0 flex-col gap-1.5 border-b border-[var(--border)] py-2.5 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 flex-1 break-words font-medium text-[var(--ink)]">
                          <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                            {item.code}
                          </span>
                          {item.title}
                        </p>
                        <span className="shrink-0 text-xs tabular-nums text-[var(--muted)]">
                          {t("common.ageDays", { days: item.ageDays })}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PlanningBadge
                          state={backlogPlanningState({
                            sprintId: item.sprintId,
                            sprintCompletedId: item.sprintCompletedId,
                            taskStatuses: item.taskStatuses ?? [],
                            status: item.status,
                          })}
                        />
                        <ScopeBadge scope={item.scope} />
                        <span className="text-xs text-[var(--muted)]">
                          {item.assignee ?? t("common.unassigned")}
                        </span>
                      </div>
                    </HoverPrefetchLink>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("report.recentlyResolved")}</CardTitle>
                <CardDescription>
                  {t(
                    isWorkspace
                      ? "progress.recentlyResolvedSubtitle"
                      : "report.recentlyResolvedSubtitle",
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {report.recentResolved.length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">
                    {t("report.recentlyResolvedEmpty")}
                  </p>
                ) : (
                  report.recentResolved.map((item) => (
                    <HoverPrefetchLink
                      key={`${item.id}-${item.resolvedAt}`}
                      href={`/backlog/${item.id}`}
                      className="flex min-w-0 flex-col gap-1 border-b border-[var(--border)] py-2.5 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)] sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-medium text-[var(--ink)]">
                          <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                            {item.code}
                          </span>
                          {item.title}
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          {t("common.resolvedAgo", {
                            scope: scopeLabel(item.scope, t),
                            when: formatDistanceToNow(
                              new Date(item.resolvedAt),
                              {
                                addSuffix: true,
                                locale: dateLocale,
                              },
                            ),
                          })}
                        </p>
                      </div>
                      <PlanningBadge state="done" />
                    </HoverPrefetchLink>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </details>
    </div>
  );
}
