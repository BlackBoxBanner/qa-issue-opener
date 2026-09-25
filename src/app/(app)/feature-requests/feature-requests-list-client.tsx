"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { StatusBadge } from "@/components/status-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import { useLocale, useT } from "@/i18n/locale-provider";
import { featureRequestStatusLabel } from "@/i18n/labels";
import {
  FEATURE_REQUEST_STATUS_VALUES,
} from "@/lib/types";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { canCreateFeatureRequest } from "@/lib/permissions";
import type { AppRole } from "@/lib/types";

export type FeatureRequestListItem = {
  id: string;
  title: string;
  status: string;
  updatedAt: string | Date;
  createdBy: { name: string };
  unfinishedIssueCount: number;
  _count: { issues: number };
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
  return qs ? `/feature-requests?${qs}` : "/feature-requests";
}

function chipClass(active: boolean) {
  return cn(
    "inline-flex min-h-10 shrink-0 items-center rounded-md border px-3 py-1.5 text-xs font-medium",
    active
      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
      : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)] hover:text-[var(--ink)]",
  );
}

export function FeatureRequestsLoadingFallback() {
  const t = useT();
  return <PageLoading label={t("featureRequests.loading")} rows={4} />;
}

export function FeatureRequestsListClient({
  featureRequests,
  total,
  page,
  totalPages,
  hasPrev,
  hasNext,
  filterBase,
  sp,
  userRole,
}: {
  featureRequests: FeatureRequestListItem[];
  total: number;
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  filterBase: { status?: string };
  sp: { status?: string };
  userRole: AppRole;
}) {
  const t = useT();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const canCreate = canCreateFeatureRequest(userRole);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
            {t("featureRequests.title")}
          </h1>
          <p className="text-sm text-[var(--muted)]">
            {t("featureRequests.subtitle")}
          </p>
        </div>
        {canCreate ? (
          <Link
            href="/feature-requests/new"
            className={cn(buttonVariants(), "shrink-0")}
          >
            {t("featureRequests.newRequest")}
          </Link>
        ) : null}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <Link href="/feature-requests" className={chipClass(!sp.status)}>
          {t("featureRequests.filterAll")}
        </Link>
        {FEATURE_REQUEST_STATUS_VALUES.map((status) => (
          <Link
            key={status}
            href={buildFilterHref(filterBase, { status, page: undefined })}
            className={chipClass(sp.status === status)}
          >
            {featureRequestStatusLabel(status, t)}
          </Link>
        ))}
      </div>

      {featureRequests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-raised)] px-4 py-10 text-center">
          <p className="text-sm text-[var(--muted)]">
            {t("featureRequests.empty")}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
          {featureRequests.map((row) => (
            <li key={row.id}>
              <HoverPrefetchLink
                href={`/feature-requests/${row.id}`}
                className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-[var(--surface)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-medium text-[var(--ink)]">
                    {row.title}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {t("featureRequests.byAuthor", {
                      name: row.createdBy.name,
                    })}
                    {" · "}
                    {t("featureRequests.linkedIssues", {
                      count: String(row._count.issues),
                      unfinished: String(row.unfinishedIssueCount),
                    })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={row.status} kind="featureRequest" />
                  <span className="text-xs text-[var(--muted)]">
                    {formatDistanceToNow(new Date(row.updatedAt), {
                      addSuffix: true,
                      locale: dateLocale,
                    })}
                  </span>
                </div>
              </HoverPrefetchLink>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2 text-sm">
          <p className="text-[var(--muted)]">
            {t("common.pageOf", {
              page: String(page),
              totalPages: String(totalPages),
            })}
          </p>
          <div className="flex gap-2">
            {hasPrev ? (
              <Link
                href={buildFilterHref(filterBase, {
                  page: String(page - 1),
                })}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                {t("common.previous")}
              </Link>
            ) : null}
            {hasNext ? (
              <Link
                href={buildFilterHref(filterBase, {
                  page: String(page + 1),
                })}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                {t("common.next")}
              </Link>
            ) : null}
          </div>
          <span className="sr-only">{total}</span>
        </div>
      ) : null}
    </div>
  );
}
