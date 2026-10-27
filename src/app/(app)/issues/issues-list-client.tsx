"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import {
  EditableGrid,
  EditableGridCell,
  EditableGridHeader,
  EditableGridRow,
  GridSelectEditor,
  GridTextEditor,
  InlineEditable,
} from "@/components/editable-grid";
import { useLocale, useT } from "@/i18n/locale-provider";
import {
  mapApiError,
  scopeLabel,
  severityLabel,
  statusLabel,
} from "@/i18n/labels";
import {
  ISSUE_SCOPES,
  ISSUE_SEVERITY_VALUES,
  type AppIssueScope,
  type AppIssueSeverity,
  type AppIssueStatus,
  type AppRole,
} from "@/lib/types";
import type { ActiveDeveloper } from "@/lib/developers";
import {
  canAssignIssue,
  canEditIssue,
  canEditSeverity,
  statusOptionsFor,
} from "@/lib/permissions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;
const UNSET_SEVERITY = "__unset__";
const UNSET_ASSIGNEE = "__unassigned__";
const GRID_COLS = "grid-cols-[minmax(0,1fr)_88px_110px_120px_96px]";

export type IssuesListIssue = {
  id: string;
  title: string;
  scope: string;
  severity: string | null;
  status: string;
  createdById: string;
  assigneeId: string | null;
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

/** Single-click navigates; double-click can open an editor without racing navigation. */
function IssueTitleLink({
  href,
  title,
  className,
  delayNav,
  children,
}: {
  href: string;
  title?: string;
  className?: string;
  delayNav: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    };
  }, []);

  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (!delayNav) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (timer.current != null) window.clearTimeout(timer.current);
    if (e.detail > 1) return;
    timer.current = window.setTimeout(() => {
      router.push(href);
    }, 280);
  }

  return (
    <HoverPrefetchLink
      href={href}
      className={className}
      title={title}
      onClick={onClick}
    >
      {children}
    </HoverPrefetchLink>
  );
}

export function IssuesListClient({
  issues: initialIssues,
  total,
  page,
  totalPages,
  hasPrev,
  hasNext,
  filterBase,
  sp,
  userRole,
  userId,
  developers,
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
  userRole: AppRole;
  userId: string;
  developers: ActiveDeveloper[];
}) {
  const t = useT();
  const router = useRouter();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const settledActive = sp.status === "RESOLVED" || sp.status === "CLOSED";
  const [moreOpen, setMoreOpen] = useState(Boolean(sp.area) || settledActive);
  const [issues, setIssues] = useState(initialIssues);

  useEffect(() => {
    setIssues(initialIssues);
  }, [initialIssues]);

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

  function patchIssue(id: string, patch: Partial<IssuesListIssue>) {
    setIssues((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  }

  async function saveIssueFields(
    issue: IssuesListIssue,
    body: Record<string, unknown>,
    optimistic: Partial<IssuesListIssue>,
  ) {
    const previous = { ...issue };
    patchIssue(issue.id, {
      ...optimistic,
      updatedAt: new Date().toISOString(),
    });
    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        patchIssue(issue.id, previous);
        toast.error(
          mapApiError(
            typeof data.error === "string" ? data.error : "Update failed",
            t,
          ),
        );
        return false;
      }
      const data = await res.json();
      if (data.issue) {
        patchIssue(issue.id, {
          title: data.issue.title ?? issue.title,
          scope: data.issue.scope ?? issue.scope,
          severity: data.issue.severity ?? null,
          assigneeId: data.issue.assigneeId ?? null,
          assignee: data.issue.assignee
            ? { name: data.issue.assignee.name }
            : null,
          updatedAt: data.issue.updatedAt ?? new Date().toISOString(),
        });
      }
      toast.success(t("toasts.issueUpdated"));
      router.refresh();
      return true;
    } catch {
      patchIssue(issue.id, previous);
      toast.error(t("errors.updateFailed"));
      return false;
    }
  }

  async function saveStatus(issue: IssuesListIssue, next: AppIssueStatus) {
    if (next === issue.status) return true;
    if (!issue.assigneeId) {
      toast.error(t("issues.statusNeedsAssignee"));
      return false;
    }
    const previous = { ...issue };
    patchIssue(issue.id, {
      status: next,
      updatedAt: new Date().toISOString(),
    });
    try {
      const res = await fetch(`/api/issues/${issue.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        patchIssue(issue.id, previous);
        toast.error(
          mapApiError(
            typeof data.error === "string" ? data.error : "Update failed",
            t,
          ),
        );
        return false;
      }
      const data = await res.json();
      if (data.issue) {
        patchIssue(issue.id, {
          status: data.issue.status,
          assigneeId: data.issue.assigneeId ?? null,
          assignee: data.issue.assignee
            ? { name: data.issue.assignee.name }
            : null,
          updatedAt: data.issue.updatedAt ?? new Date().toISOString(),
        });
      }
      toast.success(t("toasts.movedTo", { status: statusLabel(next, t) }));
      router.refresh();
      return true;
    } catch {
      patchIssue(issue.id, previous);
      toast.error(t("errors.updateFailed"));
      return false;
    }
  }

  function titleEditor(issue: IssuesListIssue, close: () => void) {
    return (
      <GridTextEditor
        value={issue.title}
        minLength={3}
        maxLength={160}
        onCancel={close}
        onSave={async (next) => {
          const ok = await saveIssueFields(
            issue,
            { title: next },
            { title: next },
          );
          if (ok) close();
        }}
      />
    );
  }

  function scopeEditor(issue: IssuesListIssue, close: () => void) {
    return (
      <GridSelectEditor
        value={issue.scope}
        onCancel={close}
        onSave={async (next) => {
          await saveIssueFields(issue, { scope: next }, { scope: next });
          close();
        }}
        options={ISSUE_SCOPES.map((s) => ({
          value: s.value,
          label: scopeLabel(s.value, t),
          textValue: scopeLabel(s.value, t),
        }))}
      />
    );
  }

  function severityEditor(issue: IssuesListIssue, close: () => void) {
    return (
      <GridSelectEditor
        value={issue.severity ?? UNSET_SEVERITY}
        onCancel={close}
        onSave={async (next) => {
          const severity = next === UNSET_SEVERITY ? null : next;
          await saveIssueFields(issue, { severity }, { severity });
          close();
        }}
        options={[
          {
            value: UNSET_SEVERITY,
            label: t("issues.severityUnset"),
            textValue: t("issues.severityUnset"),
          },
          ...ISSUE_SEVERITY_VALUES.map((value) => ({
            value,
            label: severityLabel(value, t),
            textValue: severityLabel(value, t),
          })),
        ]}
      />
    );
  }

  function statusEditor(issue: IssuesListIssue, close: () => void) {
    const current = issue.status as AppIssueStatus;
    const options = statusOptionsFor(
      userRole,
      current,
      issue.createdById,
      userId,
    );
    const values = [current, ...options.filter((s) => s !== current)];
    return (
      <GridSelectEditor
        value={current}
        onCancel={close}
        onSave={async (next) => {
          await saveStatus(issue, next as AppIssueStatus);
          close();
        }}
        options={values.map((value) => ({
          value,
          label: statusLabel(value, t),
          textValue: statusLabel(value, t),
        }))}
      />
    );
  }

  function assigneeEditor(issue: IssuesListIssue, close: () => void) {
    return (
      <GridSelectEditor
        value={issue.assigneeId ?? UNSET_ASSIGNEE}
        onCancel={close}
        onSave={async (next) => {
          const assigneeId = next === UNSET_ASSIGNEE ? null : next;
          const assignee =
            assigneeId == null
              ? null
              : {
                  name:
                    developers.find((d) => d.id === assigneeId)?.name ??
                    issue.assignee?.name ??
                    "",
                };
          await saveIssueFields(
            issue,
            { assigneeId },
            { assigneeId, assignee },
          );
          close();
        }}
        options={[
          {
            value: UNSET_ASSIGNEE,
            label: t("common.unassigned"),
            textValue: t("common.unassigned"),
          },
          ...developers.map((d) => ({
            value: d.id,
            label: d.name,
            textValue: d.name,
          })),
        ]}
      />
    );
  }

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
            className={chipClass(
              moreOpen || Boolean(sp.area) || settledActive,
              true,
            )}
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
          >
            {moreOpen ? t("issues.hideMoreFilters") : t("issues.moreFilters")}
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

      {issues.length === 0 ? (
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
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
        </div>
      ) : (
        <EditableGrid rowCount={issues.length} colCount={5}>
          <EditableGridHeader className={GRID_COLS}>
            <span>{t("issues.colTitle")}</span>
            <span>{t("issues.colScope")}</span>
            <span>{t("issues.colStatus")}</span>
            <span>{t("issues.colAssignee")}</span>
            <span>{t("issues.colUpdated")}</span>
          </EditableGridHeader>

          {issues.map((issue, rowIndex) => {
            const canEditContent = canEditIssue(
              userRole,
              issue.status as AppIssueStatus,
              issue.createdById,
              userId,
            );
            const canSeverity = canEditSeverity(userRole);
            const canAssign = canAssignIssue(userRole);
            const statusOpts = statusOptionsFor(
              userRole,
              issue.status as AppIssueStatus,
              issue.createdById,
              userId,
            );
            const canStatus =
              Boolean(issue.assigneeId) && statusOpts.length > 0;

            return (
              <EditableGridRow key={issue.id}>
                {/* Mobile card */}
                <div className="space-y-2.5 px-[var(--row-px)] py-3 lg:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <InlineEditable
                      className="min-w-0 flex-1"
                      editable={canEditContent}
                      editOnDoubleClick
                      display={
                        <IssueTitleLink
                          href={`/issues/${issue.id}`}
                          className="text-sm font-medium leading-snug text-[var(--ink)]"
                          title={
                            canEditContent
                              ? t("issues.editTitleHint")
                              : undefined
                          }
                          delayNav={canEditContent}
                        >
                          {issue.title}
                        </IssueTitleLink>
                      }
                      editor={({ close }) => titleEditor(issue, close)}
                    />
                    <InlineEditable
                      className="shrink-0"
                      editable={canStatus}
                      display={
                        <StatusBadge status={issue.status as AppIssueStatus} />
                      }
                      editor={({ close }) => statusEditor(issue, close)}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <InlineEditable
                      editable={canEditContent}
                      display={
                        <ScopeBadge scope={issue.scope as AppIssueScope} />
                      }
                      editor={({ close }) => scopeEditor(issue, close)}
                    />
                    <InlineEditable
                      editable={canSeverity}
                      display={
                        <SeverityBadge
                          severity={issue.severity as AppIssueSeverity}
                        />
                      }
                      editor={({ close }) => severityEditor(issue, close)}
                    />
                    <InlineEditable
                      editable={canAssign}
                      display={
                        <span className="rounded-md bg-[var(--hover)] px-2 py-0.5 text-xs text-[var(--muted)]">
                          {issue.assignee?.name ?? t("common.unassigned")}
                        </span>
                      }
                      editor={({ close }) => assigneeEditor(issue, close)}
                    />
                  </div>
                  <p
                    className="text-xs text-[var(--muted)]"
                    suppressHydrationWarning
                  >
                    {issue.createdBy.name}
                    <span className="mx-1.5 text-[var(--border-strong)]">
                      ·
                    </span>
                    {t("common.messagesCount", {
                      count: issue._count.messages,
                    })}
                    <span className="mx-1.5 text-[var(--border-strong)]">
                      ·
                    </span>
                    {formatDistanceToNow(new Date(issue.updatedAt), {
                      addSuffix: true,
                      locale: dateLocale,
                    })}
                  </p>
                </div>

                {/* Desktop grid */}
                <div
                  className={cn(
                    "hidden items-center gap-3 px-[var(--row-px)] py-[var(--row-py)] lg:grid",
                    GRID_COLS,
                  )}
                >
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={0}
                    editable={canEditContent}
                    editOnDoubleClick
                    display={
                      <div className="min-w-0">
                        <IssueTitleLink
                          href={`/issues/${issue.id}`}
                          className="block truncate font-medium text-[var(--ink)] hover:underline"
                          title={
                            canEditContent
                              ? t("issues.editTitleHint")
                              : undefined
                          }
                          delayNav={canEditContent}
                        >
                          {issue.title}
                        </IssueTitleLink>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <InlineEditable
                            editable={canSeverity}
                            display={
                              <SeverityBadge
                                severity={issue.severity as AppIssueSeverity}
                              />
                            }
                            editor={({ close }) => severityEditor(issue, close)}
                          />
                          <p className="truncate text-xs text-[var(--muted)]">
                            {t("common.byAuthorMessages", {
                              name: issue.createdBy.name,
                              count: issue._count.messages,
                            })}
                          </p>
                        </div>
                      </div>
                    }
                    editor={({ close }) => titleEditor(issue, close)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={1}
                    editable={canEditContent}
                    display={
                      <ScopeBadge scope={issue.scope as AppIssueScope} />
                    }
                    editor={({ close }) => scopeEditor(issue, close)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={2}
                    editable={canStatus}
                    display={
                      <StatusBadge status={issue.status as AppIssueStatus} />
                    }
                    editor={({ close }) => statusEditor(issue, close)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={3}
                    editable={canAssign}
                    display={
                      <p className="truncate text-sm text-[var(--muted)]">
                        {issue.assignee?.name ?? t("common.unassigned")}
                      </p>
                    }
                    editor={({ close }) => assigneeEditor(issue, close)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={4}
                    display={
                      <p
                        className="text-xs text-[var(--muted)]"
                        suppressHydrationWarning
                      >
                        {formatDistanceToNow(new Date(issue.updatedAt), {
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
