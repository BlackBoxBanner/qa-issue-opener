"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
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
import { useLocale, useT } from "@/i18n/locale-provider";
import {
  localizedIssueScopes,
  localizedIssueStatuses,
  scopeLabel,
} from "@/i18n/labels";
import type { QaReportStats } from "@/lib/qa-report-stats";
import type { AppIssueStatus } from "@/lib/types";

function pct(value: number) {
  return `${Math.round(value * 100)}%`;
}

function localizeAttentionReason(reason: string, t: (key: string) => string) {
  switch (reason) {
    case "waiting_verification":
    case "Waiting for your verification":
      return t("report.attentionWaitingVerification");
    case "reopened":
    case "Re-opened — confirm next steps with developer":
      return t("report.attentionReopened");
    case "unassigned":
    case "Still unassigned in backlog":
      return t("report.attentionUnassigned");
    default:
      return reason;
  }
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

export function ReportLoadingFallback() {
  const t = useT();
  return <PageLoading label={t("report.loading")} rows={6} />;
}

export function ReportClient({ report }: { report: QaReportStats }) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const statuses = localizedIssueStatuses(t);
  const scopes = localizedIssueScopes(t);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[var(--ink)] sm:text-2xl">
            {t("report.title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("report.subtitle", {
              when: formatDistanceToNow(new Date(report.generatedAt), {
                addSuffix: true,
                locale: dateLocale,
              }),
            })}
          </p>
        </div>
        <Link
          href="/issues/new"
          prefetch
          className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] sm:w-auto"
        >
          {t("report.newIssue")}
        </Link>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("report.overview")}
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          <StatTile
            label={t("report.reported")}
            value={report.totals.reported}
            href="/issues?scope=mine"
          />
          <StatTile
            label={t("report.inPipeline")}
            value={report.totals.inPipeline}
            hint={t("report.inPipelineHint")}
          />
          <StatTile
            label={t("report.readyToVerify")}
            value={report.totals.waitingVerification}
            href="/issues?scope=mine&status=READY_TO_SHIP"
            hint={t("report.readyToVerifyHint")}
          />
          <StatTile label={t("report.resolved")} value={report.totals.resolved} />
          <StatTile label={t("report.cancelled")} value={report.totals.cancelled} />
          <StatTile label={t("report.reopened")} value={report.totals.reopened} />
          <StatTile
            label={t("report.resolveRate")}
            value={pct(report.rates.resolveRate)}
            hint={t("report.resolveRateHint")}
          />
          <StatTile
            label={t("report.reopenRate")}
            value={pct(report.rates.reopenRate)}
            hint={t("report.reopenRateHint")}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("report.qualityTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <StatTile
            label={t("report.withMedia")}
            value={`${report.totals.withMedia}/${report.totals.reported}`}
            hint={pct(report.rates.mediaCoverage)}
          />
          <StatTile
            label={t("report.withHowToRecreate")}
            value={`${report.totals.withReproductionSteps}/${report.totals.reported}`}
            hint={pct(report.rates.reproductionCoverage)}
          />
          <StatTile
            label={t("report.cancelRate")}
            value={pct(report.rates.cancelRate)}
            hint={t("report.cancelRateHint")}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("report.throughput")}
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile
            label={t("report.created7d")}
            value={report.throughput.createdLast7Days}
          />
          <StatTile
            label={t("report.created30d")}
            value={report.throughput.createdLast30Days}
          />
          <StatTile
            label={t("report.resolved7d")}
            value={report.throughput.resolvedLast7Days}
          />
          <StatTile
            label={t("report.resolved30d")}
            value={report.throughput.resolvedLast30Days}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{t("report.statusBreakdown")}</CardTitle>
            <CardDescription>{t("report.statusBreakdownHint")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {statuses.map((status) => {
              const count = report.statusCounts[status.value];
              const share = report.totals.reported
                ? count / report.totals.reported
                : 0;
              return (
                <HoverPrefetchLink
                  key={status.value}
                  href={`/issues?scope=mine&status=${status.value}`}
                  className="block min-w-0 rounded-lg border border-[var(--border)] px-3 py-2 transition-colors hover:bg-[var(--hover)]"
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
            <CardTitle>{t("report.scopeBreakdown")}</CardTitle>
            <CardDescription>{t("report.scopeBreakdownHint")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {scopes.map((scope) => {
              const count = report.scopeCounts[scope.value];
              const share = report.totals.reported
                ? count / report.totals.reported
                : 0;
              return (
                <HoverPrefetchLink
                  key={scope.value}
                  href={`/issues?scope=mine&area=${scope.value}`}
                  className="block min-w-0 rounded-lg border border-[var(--border)] px-3 py-2 transition-colors hover:bg-[var(--hover)]"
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
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("report.agingBacklog")}
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile
            label={t("report.openOver3Days")}
            value={report.aging.over3Days}
          />
          <StatTile
            label={t("report.openOver7Days")}
            value={report.aging.over7Days}
          />
          <StatTile
            label={t("report.openOver14Days")}
            value={report.aging.over14Days}
          />
          <StatTile
            label={t("report.avgOpenAge")}
            value={t("common.ageDays", { days: report.aging.avgOpenAgeDays })}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{t("report.attentionTitle")}</CardTitle>
            <CardDescription>{t("report.attentionSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {report.attention.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                {t("report.attentionEmpty")}
              </p>
            ) : (
              report.attention.map((item) => (
                <HoverPrefetchLink
                  key={`${item.id}-${item.reason}`}
                  href={`/issues/${item.id}`}
                  className="flex min-w-0 flex-col gap-2 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)] sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium text-[var(--ink)]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 break-words text-xs text-[var(--muted)]">
                      {localizeAttentionReason(item.reason, t)}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={item.status} />
                  </div>
                </HoverPrefetchLink>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("report.oldestTitle")}</CardTitle>
            <CardDescription>{t("report.oldestSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {report.oldestOpen.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                {t("report.oldestEmpty")}
              </p>
            ) : (
              report.oldestOpen.map((item) => (
                <HoverPrefetchLink
                  key={item.id}
                  href={`/issues/${item.id}`}
                  className="flex min-w-0 flex-col gap-2 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 flex-1 break-words font-medium text-[var(--ink)]">
                      {item.title}
                    </p>
                    <span className="shrink-0 text-xs tabular-nums text-[var(--muted)]">
                      {t("common.ageDays", { days: item.ageDays })}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={item.status} />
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
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("report.recentlyResolved")}</CardTitle>
          <CardDescription>{t("report.recentlyResolvedSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {report.recentResolved.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              {t("report.recentlyResolvedEmpty")}
            </p>
          ) : (
            report.recentResolved.map((item) => (
              <HoverPrefetchLink
                key={`${item.id}-${item.resolvedAt}`}
                href={`/issues/${item.id}`}
                className="flex min-w-0 flex-col gap-1 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:bg-[var(--hover)] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium text-[var(--ink)]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {t("common.resolvedAgo", {
                      scope: scopeLabel(item.scope, t),
                      when: formatDistanceToNow(new Date(item.resolvedAt), {
                        addSuffix: true,
                        locale: dateLocale,
                      }),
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
