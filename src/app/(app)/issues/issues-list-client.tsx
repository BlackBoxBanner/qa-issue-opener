"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import { useLocale, useT } from "@/i18n/locale-provider";
import { statusLabel, scopeLabel } from "@/i18n/labels";
import {
  ISSUE_SCOPES,
  type AppIssueScope,
  type AppIssueSeverity,
  type AppIssueStatus,
} from "@/lib/types";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;

export type IssuesListIssue = {
  id: string;
  title: string;
  scope: string;
  severity: string | null;
  status: string;
  updatedAt: string | Date;
  createdBy: { name: string };
  assignee: { name: string } | null;
  _count: { messages: number };
};

function buildFilterHref(
  base: Record<string, string | undefined>,
  overrides: Record<string, string | undefined> = {},
) {
  const params = new URLSearchParams();
  const merged = { ...base, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/issues?${qs}` : "/issues";
}

function chipClass(active: boolean, dashed = false) {
  return cn(
    "inline-flex min-h-10 shrink-0 items-center rounded-md border px-3 py-1.5 text-xs font-medium",
    active
      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
      : dashed
        ? "border-dashed border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)]"
        : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)] hover:text-[var(--ink)]",
  );
}

export function IssuesListClient({
  issues,
  total,
  page,
  totalPages,
  hasPrev,
  hasNext,
  filterBase,
  sp,
  userRole,
}: {
  issues: IssuesListIssue[];
  total: number;
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  filterBase: {
    scope?: string;
    status?: string;
    area?: string;
    all?: string;
  };
  sp: {
    scope?: string;
    status?: string;
    area?: string;
  };
  userRole: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const settledActive =
    sp.status === "RESOLVED" || sp.status === "CLOSED";
  const [moreOpen, setMoreOpen] = useState(
    Boolean(sp.area) || settledActive,
  );

  const ownershipFilters = [
    {
      href: "/issues?scope=needs",
      label: t("issues.filterNeedsMe"),
      show: userRole !== "PM",
      active: sp.scope === "needs",
    },
    {
      href: "/issues?all=1",
      label: t("issues.filterAll"),
      active: !sp.scope && !sp.status && !sp.area,
    },
    {
      href: "/issues?scope=mine",
      label: t("issues.filterMyIssues"),
      show: userRole === "QA" || userRole === "ADMIN",
      active: sp.scope === "mine",
    },
    {
      href: "/issues?scope=assigned",
      label: t("issues.filterAssignedToMe"),
      show: userRole === "DEVELOPER" || userRole === "ADMIN",
      active: sp.scope === "assigned",
    },
  ];

  const liveStatusFilters = [
    "OPEN",
    "IN_PROGRESS",
    "DEPLOY_PENDING",
    "READY_TO_SHIP",
    "REOPENED",
  ] as const;

  const settledStatusFilters = ["RESOLVED", "CLOSED"] as const;

  const areaFilters = ISSUE_SCOPES.map((scope) => ({
    href: buildFilterHref(
      { scope: sp.scope, status: sp.status },
      { area: scope.value },
    ),
    label: scopeLabel(scope.value, t),
    active: sp.area === scope.value,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
            {t("issues.title")}
          </h1>
          <p className="text-sm text-[var(--muted)]">{t("issues.subtitle")}</p>
        </div>
        {userRole === "QA" && (
          <Link
            href="/issues/new"
            prefetch
            className={cn(buttonVariants(), "w-full sm:w-auto")}
          >
            {t("issues.newIssue")}
          </Link>
        )}
      </div>

      <div className="space-y-2">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          {ownershipFilters
            .filter((f) => f.show !== false)
            .map((f) => (
              <Link
                key={f.href}
                href={f.href}
                prefetch
                className={chipClass(f.active)}
              >
                {f.label}
              </Link>
            ))}
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          {liveStatusFilters.map((status) => {
            const href = buildFilterHref(
              { scope: sp.scope, area: sp.area },
              { status },
            );
            const active = sp.status === status;
            return (
              <Link
                key={href}
                href={href}
                prefetch
                className={chipClass(active)}
              >
                {statusLabel(status, t)}
              </Link>
            );
          })}
          <button
            type="button"
            className={chipClass(moreOpen || Boolean(sp.area) || settledActive, true)}
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
          >
            {moreOpen
              ? t("issues.hideMoreFilters")
              : t("issues.moreFilters")}
          </button>
        </div>
        {moreOpen ? (
          <div className="space-y-2">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
              {settledStatusFilters.map((status) => {
                const href = buildFilterHref(
                  { scope: sp.scope, area: sp.area },
                  { status },
                );
                const active = sp.status === status;
                return (
                  <Link
                    key={href}
                    href={href}
                    prefetch
                    className={chipClass(active, true)}
                  >
                    {statusLabel(status, t)}
                  </Link>
                );
              })}
            </div>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
              {areaFilters.map((f) => (
                <Link
                  key={f.href}
                  href={f.href}
                  prefetch
                  className={chipClass(f.active)}
                >
                  {f.label}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
        <div className="hidden grid-cols-[minmax(0,1fr)_88px_110px_120px_96px] gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-[var(--row-px)] py-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)] lg:grid">
          <span>{t("issues.colTitle")}</span>
          <span>{t("issues.colScope")}</span>
          <span>{t("issues.colStatus")}</span>
          <span>{t("issues.colAssignee")}</span>
          <span>{t("issues.colUpdated")}</span>
        </div>
        {issues.length === 0 ? (
          <div className="space-y-3 px-[var(--row-px)] py-10 text-center">
            <p className="text-sm text-[var(--muted)]">
              {sp.scope || sp.status || sp.area
                ? t("issues.empty")
                : t("issues.emptyFirst")}
            </p>
            <div className="flex flex-col items-center justify-center gap-2 sm:flex-row">
              {sp.scope || sp.status || sp.area ? (
                <Link
                  href="/issues?all=1"
                  className={cn(buttonVariants({ variant: "outline" }))}
                >
                  {t("issues.clearFilters")}
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          issues.map((issue) => (
            <HoverPrefetchLink
              key={issue.id}
              href={`/issues/${issue.id}`}
              className="block border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface)]"
            >
              <div className="space-y-2.5 px-[var(--row-px)] py-3 lg:hidden">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-[var(--ink)]">
                    {issue.title}
                  </p>
                  <div className="shrink-0">
                    <StatusBadge status={issue.status as AppIssueStatus} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <ScopeBadge scope={issue.scope as AppIssueScope} />
                  <SeverityBadge severity={issue.severity as AppIssueSeverity} />
                  <span className="rounded-md bg-[var(--hover)] px-2 py-0.5 text-xs text-[var(--muted)]">
                    {issue.assignee?.name ?? t("common.unassigned")}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted)]" suppressHydrationWarning>
                  {issue.createdBy.name}
                  <span className="mx-1.5 text-[var(--border-strong)]">·</span>
                  {t("common.messagesCount", { count: issue._count.messages })}
                  <span className="mx-1.5 text-[var(--border-strong)]">·</span>
                  {formatDistanceToNow(new Date(issue.updatedAt), {
                    addSuffix: true,
                    locale: dateLocale,
                  })}
                </p>
              </div>

              <div className="hidden grid-cols-[minmax(0,1fr)_88px_110px_120px_96px] items-center gap-3 px-[var(--row-px)] py-[var(--row-py)] lg:grid">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--ink)]">
                    {issue.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <SeverityBadge severity={issue.severity as AppIssueSeverity} />
                    <p className="truncate text-xs text-[var(--muted)]">
                      {t("common.byAuthorMessages", {
                        name: issue.createdBy.name,
                        count: issue._count.messages,
                      })}
                    </p>
                  </div>
                </div>
                <ScopeBadge scope={issue.scope as AppIssueScope} />
                <StatusBadge status={issue.status as AppIssueStatus} />
                <p className="truncate text-sm text-[var(--muted)]">
                  {issue.assignee?.name ?? t("common.unassigned")}
                </p>
                <p className="text-xs text-[var(--muted)]" suppressHydrationWarning>
                  {formatDistanceToNow(new Date(issue.updatedAt), {
                    addSuffix: true,
                    locale: dateLocale,
                  })}
                </p>
              </div>
            </HoverPrefetchLink>
          ))
        )}
      </div>

      {total > 0 ? (
        <div className="flex flex-col gap-3 text-sm text-[var(--muted)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p>
            {t("common.showingRangeOf", {
              from: (page - 1) * PAGE_SIZE + 1,
              to: Math.min(page * PAGE_SIZE, total),
              total,
            })}
          </p>
          <div className="flex gap-2">
            {hasPrev ? (
              <Link
                href={buildFilterHref(filterBase, { page: String(page - 1) })}
                prefetch
                className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface)]"
              >
                {t("common.previous")}
              </Link>
            ) : (
              <span className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)] opacity-50">
                {t("common.previous")}
              </span>
            )}
            <span className="px-2 py-1.5 text-xs">
              {t("common.pageOf", { page, totalPages })}
            </span>
            {hasNext ? (
              <Link
                href={buildFilterHref(filterBase, { page: String(page + 1) })}
                prefetch
                className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface)]"
              >
                {t("common.next")}
              </Link>
            ) : (
              <span className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)] opacity-50">
                {t("common.next")}
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function IssuesLoadingFallback() {
  const t = useT();
  return <PageLoading label={t("issues.loading")} />;
}
