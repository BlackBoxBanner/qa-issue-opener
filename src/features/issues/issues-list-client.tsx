"use client";

import {
  FormEvent,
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
import { AssigneeBadge, AssigneeOption } from "@/components/assignee-badge";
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
  GridSelectControl,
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
import { DatePicker } from "@/components/ui/date-picker";
import { isCalendarDateOverdue } from "@/lib/due-buckets";
import {
  canAssignIssue,
  canEditIssue,
  canEditIssueDates,
  canEditSeverity,
  statusOptionsFor,
} from "@/lib/permissions";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";
import { buildIssuesHref, type IssuesFilterBase } from "@/lib/issues-list-href";
import type { IssueViewMode } from "@/lib/issue-timeline";
import dynamic from "next/dynamic";
import { IssuesCommandBar } from "./issues-command-bar";
import { IssuesWorkSurface } from "./issues-work-surface";
import { IssuesEmptyState } from "./issues-empty-state";
import { IssuesCalendarHeaderNav } from "./issues-calendar-nav";

const IssuesGanttView = dynamic(() =>
  import("./issues-gantt-view").then((mod) => mod.IssuesGanttView),
);
const IssuesCalendarView = dynamic(() =>
  import("./issues-calendar-view").then((mod) => mod.IssuesCalendarView),
);
const IssuesPeopleView = dynamic(() =>
  import("./issues-people-view").then((mod) => mod.IssuesPeopleView),
);

const PAGE_SIZE = 50;
const UNSET_SEVERITY = "__unset__";
const UNSET_ASSIGNEE = "__unassigned__";
/** Table from the laptop breakpoint up; narrower viewports use stacked rows. */
const GRID_COLS =
  "w-full min-w-[60rem] grid-cols-[minmax(9rem,1fr)_minmax(7rem,8.5rem)_minmax(8.5rem,10rem)_minmax(8.5rem,10rem)_minmax(12.5rem,14rem)_minmax(11rem,12.5rem)]";
const STICKY_TITLE_CELL =
  "lg:sticky lg:left-0 lg:z-10 lg:border-r lg:border-[var(--border)] lg:bg-[var(--panel)]";
const STICKY_TITLE_HEADER =
  "lg:sticky lg:left-0 lg:z-20 lg:border-r lg:border-[var(--border)] lg:bg-[var(--surface)]";

export type IssuesListIssue = {
  id: string;
  code: string;
  title: string;
  scope: string;
  severity: string | null;
  status: string;
  createdById: string;
  assigneeId: string | null;
  startDate: string | null;
  dueDate: string | null;
  updatedAt: string | Date;
  createdBy: { name: string };
  assignee: { name: string } | null;
  _count: { messages: number };
};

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
  view,
  month,
  truncated = false,
}: {
  issues: IssuesListIssue[];
  total: number;
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  filterBase: IssuesFilterBase;
  sp: {
    scope?: string;
    status?: string;
    area?: string;
    q?: string;
    severity?: string;
    assignee?: string;
    due?: string;
    sort?: string;
  };
  userRole: AppRole;
  userId: string;
  developers: ActiveDeveloper[];
  view: IssueViewMode;
  month?: string;
  truncated?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const [q, setQ] = useState(sp.q ?? "");
  const [prevSpQ, setPrevSpQ] = useState(sp.q);
  const [issues, setIssues] = useState(initialIssues);
  const [prevInitialIssues, setPrevInitialIssues] = useState(initialIssues);
  if (initialIssues !== prevInitialIssues) {
    setPrevInitialIssues(initialIssues);
    setIssues(initialIssues);
  }
  if (sp.q !== prevSpQ) {
    setPrevSpQ(sp.q);
    setQ(sp.q ?? "");
  }

  const hasAnyListFilter = Boolean(
    sp.scope ||
    sp.status ||
    sp.area ||
    sp.q ||
    sp.severity ||
    sp.assignee ||
    sp.due,
  );

  function pushFilters(overrides: Record<string, string | undefined>) {
    router.push(buildIssuesHref(filterBase, { ...overrides, page: undefined }));
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    pushFilters({ q: q.trim() || undefined });
  }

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
      const res = await fetch(`/api/backlog-items/${issue.id}`, {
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
          dueDate: data.issue.dueDate ?? null,
          startDate: data.issue.startDate ?? null,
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
      const res = await fetch(`/api/backlog-items/${issue.id}`, {
        method: "PATCH",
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

  function scopeOptions() {
    return ISSUE_SCOPES.map((s) => ({
      value: s.value,
      label: <ScopeBadge scope={s.value} />,
      textValue: scopeLabel(s.value, t),
    }));
  }

  function scopeControl(issue: IssuesListIssue, editable: boolean) {
    if (!editable) {
      return <ScopeBadge scope={issue.scope as AppIssueScope} />;
    }
    return (
      <GridSelectControl
        value={issue.scope}
        onSave={async (next) => {
          await saveIssueFields(issue, { scope: next }, { scope: next });
        }}
        options={scopeOptions()}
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

  function statusControl(issue: IssuesListIssue, editable: boolean) {
    const current = issue.status as AppIssueStatus;
    if (!editable) {
      return <StatusBadge status={current} />;
    }
    const options = statusOptionsFor(
      userRole,
      current,
      issue.createdById,
      userId,
    );
    const values = [current, ...options.filter((s) => s !== current)];
    return (
      <GridSelectControl
        value={current}
        onSave={async (next) => {
          await saveStatus(issue, next as AppIssueStatus);
        }}
        options={values.map((value) => ({
          value,
          label: <StatusBadge status={value} />,
          textValue: statusLabel(value, t),
        }))}
      />
    );
  }

  function dueDateControl(issue: IssuesListIssue, editable: boolean) {
    const overdue = isCalendarDateOverdue(issue.dueDate, issue.status);
    if (!editable) {
      return (
        <span
          className={cn(
            "text-xs",
            issue.dueDate
              ? overdue
                ? "font-medium text-rose-600"
                : "text-[var(--ink)]"
              : "text-[var(--muted)]",
          )}
        >
          {issue.dueDate ?? "—"}
        </span>
      );
    }
    return (
      <DatePicker
        value={issue.dueDate ?? ""}
        onChange={async (value) => {
          const dueDate = value || null;
          await saveIssueFields(issue, { dueDate }, { dueDate });
        }}
        placeholder={t("issues.dueDateUnset")}
        clearable
      />
    );
  }

  function assigneeControl(issue: IssuesListIssue, editable: boolean) {
    if (!editable) {
      return <AssigneeBadge name={issue.assignee?.name} />;
    }
    return (
      <GridSelectControl
        value={issue.assigneeId ?? UNSET_ASSIGNEE}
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
        }}
        options={[
          {
            value: UNSET_ASSIGNEE,
            label: <AssigneeOption name={t("common.unassigned")} unassigned />,
            textValue: t("common.unassigned"),
          },
          ...developers.map((d) => ({
            value: d.id,
            label: <AssigneeOption name={d.name} />,
            textValue: d.name,
          })),
        ]}
      />
    );
  }

  const listPaginationFooter =
    view === "list" && total > 0 ? (
      <div className="flex flex-col gap-3 text-sm text-[var(--muted)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-center text-xs sm:text-left sm:text-sm">
          {t("common.showingRangeOf", {
            from: (page - 1) * PAGE_SIZE + 1,
            to: Math.min(page * PAGE_SIZE, total),
            total,
          })}
        </p>
        <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
          {hasPrev ? (
            <Link
              href={buildIssuesHref(filterBase, { page: String(page - 1) })}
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
              href={buildIssuesHref(filterBase, { page: String(page + 1) })}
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
    ) : null;

  return (
    <div className="w-full min-w-0 space-y-4">
      <PageHeader
        title={t("issues.title")}
        description={t("issues.subtitle")}
        actions={
          userRole === "QA" ? (
            <Link
              href="/issues/new"
              prefetch
              className={cn(buttonVariants(), "w-full sm:w-auto")}
            >
              {t("issues.newIssue")}
            </Link>
          ) : null
        }
      />

      <IssuesCommandBar
        filterBase={filterBase}
        sp={sp}
        view={view}
        total={total}
        page={page}
        q={q}
        setQ={setQ}
        onSearch={onSearch}
        pushFilters={pushFilters}
        userRole={userRole}
        developers={developers}
      />

      <IssuesWorkSurface
        view={view}
        truncated={truncated}
        headerExtra={
          view === "calendar" ? (
            <IssuesCalendarHeaderNav
              filterBase={filterBase}
              monthParam={month}
            />
          ) : null
        }
        footer={listPaginationFooter ?? undefined}
      >
        {issues.length === 0 ? (
          <IssuesEmptyState
            hasAnyListFilter={hasAnyListFilter}
            userRole={userRole}
          />
        ) : view === "gantt" ? (
          <IssuesGanttView issues={issues} />
        ) : view === "calendar" ? (
          <IssuesCalendarView
            issues={issues}
            filterBase={filterBase}
            monthParam={month}
          />
        ) : view === "people" ? (
          <IssuesPeopleView issues={issues} />
        ) : (
          <EditableGrid
            rowCount={issues.length}
            colCount={6}
            className="!mx-0 w-full min-w-0 max-w-full overflow-x-auto border-0 border-y-0 bg-[var(--panel)]"
          >
            <EditableGridHeader
              showFrom="lg"
              className={cn(GRID_COLS, "bg-[var(--surface)]")}
            >
              <span className={cn("min-w-0", STICKY_TITLE_HEADER)}>
                {t("issues.colTitle")}
              </span>
              <span className="min-w-0">{t("issues.colScope")}</span>
              <span className="min-w-0">{t("issues.colStatus")}</span>
              <span className="min-w-0">{t("issues.colAssignee")}</span>
              <span className="min-w-0">{t("issues.colDue")}</span>
              <span className="min-w-0">{t("issues.colUpdated")}</span>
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
              const canDates = canEditIssueDates(
                userRole,
                issue.createdById,
                userId,
              );
              const statusOpts = statusOptionsFor(
                userRole,
                issue.status as AppIssueStatus,
                issue.createdById,
                userId,
              );
              const canStatus =
                Boolean(issue.assigneeId) && statusOpts.length > 0;
              const updatedLabel = formatDistanceToNow(
                new Date(issue.updatedAt),
                { addSuffix: true, locale: dateLocale },
              );

              return (
                <EditableGridRow key={issue.id}>
                  {/* Mobile card */}
                  <div className="min-w-0 max-w-full space-y-2.5 overflow-hidden px-3 py-3 sm:px-4 lg:hidden">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <InlineEditable
                        className="min-w-0 flex-1"
                        editable={canEditContent}
                        editOnDoubleClick
                        display={
                          <IssueTitleLink
                            href={`/issues/${issue.id}`}
                            className="line-clamp-2 text-sm font-medium leading-snug break-words text-[var(--ink)]"
                            title={
                              canEditContent
                                ? t("issues.editTitleHint")
                                : undefined
                            }
                            delayNav={canEditContent}
                          >
                            <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                              {issue.code}
                            </span>
                            {issue.title}
                          </IssueTitleLink>
                        }
                        editor={({ close }) => titleEditor(issue, close)}
                      />
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                        {statusControl(issue, canStatus)}
                      </div>
                    </div>
                    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1.5">
                      {scopeControl(issue, canEditContent)}
                      <InlineEditable
                        editable={canSeverity}
                        display={
                          <SeverityBadge
                            severity={issue.severity as AppIssueSeverity}
                          />
                        }
                        editor={({ close }) => severityEditor(issue, close)}
                      />
                      {assigneeControl(issue, canAssign)}
                      {dueDateControl(issue, canDates)}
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
                      {updatedLabel}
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
                      className={STICKY_TITLE_CELL}
                      display={
                        <div className="min-w-0">
                          <IssueTitleLink
                            href={`/issues/${issue.id}`}
                            className="line-clamp-2 block break-words font-medium text-[var(--ink)] hover:underline"
                            title={
                              canEditContent
                                ? t("issues.editTitleHint")
                                : undefined
                            }
                            delayNav={canEditContent}
                          >
                            <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                              {issue.code}
                            </span>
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
                              editor={({ close }) =>
                                severityEditor(issue, close)
                              }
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
                      className="min-w-0"
                      display={scopeControl(issue, canEditContent)}
                    />
                    <EditableGridCell
                      rowIndex={rowIndex}
                      colIndex={2}
                      className="min-w-0"
                      display={statusControl(issue, canStatus)}
                    />
                    <EditableGridCell
                      rowIndex={rowIndex}
                      colIndex={3}
                      className="min-w-0"
                      display={assigneeControl(issue, canAssign)}
                    />
                    <EditableGridCell
                      rowIndex={rowIndex}
                      colIndex={4}
                      className="min-w-0"
                      display={dueDateControl(issue, canDates)}
                    />
                    <EditableGridCell
                      rowIndex={rowIndex}
                      colIndex={5}
                      className="min-w-0"
                      display={
                        <p
                          className="whitespace-nowrap text-xs text-[var(--muted)]"
                          suppressHydrationWarning
                          title={updatedLabel}
                        >
                          {updatedLabel}
                        </p>
                      }
                    />
                  </div>
                </EditableGridRow>
              );
            })}
          </EditableGrid>
        )}
      </IssuesWorkSurface>
    </div>
  );
}

export function IssuesLoadingFallback() {
  const t = useT();
  return <PageLoading label={t("issues.loading")} />;
}
