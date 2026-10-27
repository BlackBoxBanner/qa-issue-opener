"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import {
  EditableGrid,
  EditableGridCell,
  EditableGridHeader,
  EditableGridRow,
  GridSelectEditor,
  InlineEditable,
} from "@/components/editable-grid";
import { useLocale, useT } from "@/i18n/locale-provider";
import { featureRequestStatusLabel, mapApiError } from "@/i18n/labels";
import {
  FEATURE_REQUEST_STATUS_VALUES,
  type AppFeatureRequestStatus,
  type AppRole,
} from "@/lib/types";
import {
  canCreateFeatureRequest,
  featureRequestActionsFor,
  type FeatureRequestAction,
} from "@/lib/permissions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const GRID_COLS = "grid-cols-[minmax(0,1fr)_120px_96px]";

const ACTION_LABEL_KEYS: Record<FeatureRequestAction, string> = {
  start: "featureRequests.actionStart",
  complete: "featureRequests.actionComplete",
  fail: "featureRequests.actionFail",
  cancel: "featureRequests.actionCancel",
};

export type FeatureRequestListItem = {
  id: string;
  title: string;
  status: string;
  createdById: string;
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
  featureRequests: initialRows,
  total,
  page,
  totalPages,
  hasPrev,
  hasNext,
  filterBase,
  sp,
  userRole,
  userId,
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
  userId: string;
}) {
  const t = useT();
  const router = useRouter();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const canCreate = canCreateFeatureRequest(userRole);
  const [rows, setRows] = useState(initialRows);

  useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);

  async function runAction(
    row: FeatureRequestListItem,
    action: FeatureRequestAction,
  ) {
    const previous = { ...row };
    try {
      const res = await fetch(`/api/feature-requests/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          mapApiError(
            typeof data.error === "string" ? data.error : "Update failed",
            t,
          ),
        );
        setRows((prev) =>
          prev.map((r) => (r.id === row.id ? previous : r)),
        );
        return false;
      }
      const data = await res.json();
      if (data.featureRequest) {
        setRows((prev) =>
          prev.map((r) =>
            r.id === row.id
              ? {
                  ...r,
                  status: data.featureRequest.status,
                  updatedAt:
                    data.featureRequest.updatedAt ??
                    new Date().toISOString(),
                }
              : r,
          ),
        );
      }
      toast.success(t("toasts.featureRequestUpdated"));
      router.refresh();
      return true;
    } catch {
      setRows((prev) => prev.map((r) => (r.id === row.id ? previous : r)));
      toast.error(t("errors.updateFailed"));
      return false;
    }
  }

  function statusEditor(row: FeatureRequestListItem, close: () => void) {
    const actions = featureRequestActionsFor(
      userRole,
      row.status as AppFeatureRequestStatus,
      row.createdById,
      userId,
    );
    const currentValue = `status:${row.status}`;
    return (
      <GridSelectEditor
        value={currentValue}
        onCancel={close}
        onSave={async (next) => {
          if (next.startsWith("status:")) {
            close();
            return;
          }
          const action = next.replace(/^action:/, "") as FeatureRequestAction;
          await runAction(row, action);
          close();
        }}
        options={[
          {
            value: currentValue,
            label: featureRequestStatusLabel(row.status, t),
            textValue: featureRequestStatusLabel(row.status, t),
          },
          ...actions.map((action) => ({
            value: `action:${action}`,
            label: t(ACTION_LABEL_KEYS[action]),
            textValue: t(ACTION_LABEL_KEYS[action]),
          })),
        ]}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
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

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-raised)] px-4 py-10 text-center">
          <p className="text-sm text-[var(--muted)]">
            {t("featureRequests.empty")}
          </p>
        </div>
      ) : (
        <EditableGrid rowCount={rows.length} colCount={3}>
          <EditableGridHeader className={GRID_COLS}>
            <span>{t("featureRequests.colTitle")}</span>
            <span>{t("featureRequests.colStatus")}</span>
            <span>{t("featureRequests.colUpdated")}</span>
          </EditableGridHeader>

          {rows.map((row, rowIndex) => {
            const actions = featureRequestActionsFor(
              userRole,
              row.status as AppFeatureRequestStatus,
              row.createdById,
              userId,
            );
            const canChangeStatus = actions.length > 0;

            return (
              <EditableGridRow key={row.id}>
                <div className="flex flex-col gap-2 px-4 py-3 lg:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <HoverPrefetchLink
                      href={`/feature-requests/${row.id}`}
                      className="min-w-0 flex-1 truncate font-medium text-[var(--ink)]"
                    >
                      {row.title}
                    </HoverPrefetchLink>
                    <InlineEditable
                      className="shrink-0"
                      editable={canChangeStatus}
                      display={
                        <StatusBadge
                          status={row.status}
                          kind="featureRequest"
                        />
                      }
                      editor={({ close }) => statusEditor(row, close)}
                    />
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    {t("featureRequests.byAuthor", {
                      name: row.createdBy.name,
                    })}
                    {" · "}
                    {t("featureRequests.linkedIssues", {
                      count: String(row._count.issues),
                      unfinished: String(row.unfinishedIssueCount),
                    })}
                    {" · "}
                    <span suppressHydrationWarning>
                      {formatDistanceToNow(new Date(row.updatedAt), {
                        addSuffix: true,
                        locale: dateLocale,
                      })}
                    </span>
                  </p>
                </div>

                <div
                  className={cn(
                    "hidden items-center gap-3 px-[var(--row-px)] py-[var(--row-py)] lg:grid",
                    GRID_COLS,
                  )}
                >
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={0}
                    display={
                      <div className="min-w-0">
                        <HoverPrefetchLink
                          href={`/feature-requests/${row.id}`}
                          className="block truncate font-medium text-[var(--ink)] hover:underline"
                        >
                          {row.title}
                        </HoverPrefetchLink>
                        <p className="mt-1 truncate text-xs text-[var(--muted)]">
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
                    }
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={1}
                    editable={canChangeStatus}
                    display={
                      <StatusBadge
                        status={row.status}
                        kind="featureRequest"
                      />
                    }
                    editor={({ close }) => statusEditor(row, close)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={2}
                    display={
                      <p
                        className="text-xs text-[var(--muted)]"
                        suppressHydrationWarning
                      >
                        {formatDistanceToNow(new Date(row.updatedAt), {
                          addSuffix: true,
                          locale: dateLocale,
                        })}
                      </p>
                    }
                  />
                </div>
              </EditableGridRow>
            );
          })}
        </EditableGrid>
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
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                )}
              >
                {t("common.previous")}
              </Link>
            ) : null}
            {hasNext ? (
              <Link
                href={buildFilterHref(filterBase, {
                  page: String(page + 1),
                })}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                )}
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
