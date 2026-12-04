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
  ISSUE_STATUS_VALUES,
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
import { FilterChipLink } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;
const FILTER_ANY = "__any__";
const UNSET_SEVERITY = "__unset__";
const ASSIGNEE_UNASSIGNED = "unassigned";
const UNSET_ASSIGNEE = "__unassigned__";
const GRID_COLS =
  "grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_minmax(7.5rem,11rem)_7.5rem]";

export type IssuesListIssue = {
  id: string;
  code: string;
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
    q?: string;
    severity?: string;
    assignee?: string;
    all?: string;
  };
  sp: {
    scope?: string;
    status?: string;
    area?: string;
    q?: string;
    severity?: string;
    assignee?: string;
  };
  userRole: AppRole;
  userId: string;
  developers: ActiveDeveloper[];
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
    sp.scope || sp.status || sp.area || sp.q || sp.severity || sp.assignee,
  );

  function pushFilters(overrides: Record<string, string | undefined>) {
    router.push(buildFilterHref(filterBase, { ...overrides, page: undefined }));
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    pushFilters({ q: q.trim() || undefined });
  }

  const ownershipFilters = [
    {
      href: buildFilterHref(filterBase, {
        scope: "needs",
        all: undefined,
        page: undefined,
      }),
      label: t("issues.filterNeedsMe"),
      show: userRole !== "PM",
      active: sp.scope === "needs",
    },
    {
      href: "/issues?all=1",
      label: t("issues.filterAll"),
      active: !hasAnyListFilter,
    },
    {
      href: buildFilterHref(filterBase, {
        scope: "mine",
        all: undefined,
        page: undefined,
      }),
      label: t("issues.filterMyIssues"),
      show: userRole === "QA" || userRole === "ADMIN",
      active: sp.scope === "mine",
    },
    {
      href: buildFilterHref(filterBase, {
        scope: "assigned",
        all: undefined,
        page: undefined,
      }),
      label: t("issues.filterAssignedToMe"),
      show: userRole === "DEVELOPER" || userRole === "ADMIN",
      active: sp.scope === "assigned",
    },
  ];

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

  return (
    <div className="w-full space-y-5">
      <PageHeader
        eyebrow={t("nav.issues")}
        title={t("issues.title")}
        description={t("issues.subtitle")}
        actions={
          userRole === "QA" ? (
            <Link
              href="/issues/new"
              prefetch
              className={cn(buttonVariants({ size: "sm" }), "w-full sm:w-auto")}
            >
              {t("issues.newIssue")}
            </Link>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-3">
        <form
          onSubmit={onSearch}
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("issues.searchPlaceholder")}
            aria-label={t("issues.searchPlaceholder")}
            className="h-8 min-h-8 min-w-0 flex-1 sm:max-w-md"
          />
          <button
            type="submit"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            {t("issues.search")}
          </button>
          {sp.q ? (
            <button
              type="button"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              onClick={() => pushFilters({ q: undefined })}
            >
              {t("issues.clearSearch")}
            </button>
          ) : null}
        </form>

        <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-end lg:gap-3">
          <div className="-mx-1 flex flex-wrap items-center gap-1 px-1 lg:pb-0.5">
            {ownershipFilters
              .filter((f) => f.show !== false)
              .map((f) => (
                <FilterChipLink
                  key={f.href}
                  href={f.href}
                  prefetch
                  active={f.active}
                >
                  {f.label}
                </FilterChipLink>
              ))}
          </div>

          <div className="grid w-full gap-2 sm:grid-cols-2 lg:ml-auto lg:w-auto lg:grid-cols-4">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-[var(--muted)]">
                {t("issues.filterStatus")}
              </span>
              <Select
                value={sp.status ?? FILTER_ANY}
                onValueChange={(value) => {
                  pushFilters({
                    status: value === FILTER_ANY ? undefined : value,
                  });
                }}
              >
                <SelectTrigger className="h-8 min-h-8 w-full sm:min-w-[9.5rem]">
                  <SelectValue placeholder={t("issues.filterAny")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={FILTER_ANY}>
                    {t("issues.filterAny")}
                  </SelectItem>
                  {ISSUE_STATUS_VALUES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {statusLabel(status, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-[var(--muted)]">
                {t("issues.filterScopeArea")}
              </span>
              <Select
                value={sp.area ?? FILTER_ANY}
                onValueChange={(value) => {
                  pushFilters({
                    area: value === FILTER_ANY ? undefined : value,
                  });
                }}
              >
                <SelectTrigger className="h-8 min-h-8 w-full sm:min-w-[9.5rem]">
                  <SelectValue placeholder={t("issues.filterAny")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={FILTER_ANY}>
                    {t("issues.filterAny")}
                  </SelectItem>
                  {ISSUE_SCOPES.map((scope) => (
                    <SelectItem key={scope.value} value={scope.value}>
                      {scopeLabel(scope.value, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-[var(--muted)]">
                {t("issues.filterSeverity")}
              </span>
              <Select
                value={sp.severity ?? FILTER_ANY}
                onValueChange={(value) => {
                  pushFilters({
                    severity: value === FILTER_ANY ? undefined : value,
                  });
                }}
              >
                <SelectTrigger className="h-8 min-h-8 w-full sm:min-w-[9.5rem]">
                  <SelectValue placeholder={t("issues.filterAny")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={FILTER_ANY}>
                    {t("issues.filterAny")}
                  </SelectItem>
                  <SelectItem value="unset">
                    {t("issues.severityUnset")}
                  </SelectItem>
                  {ISSUE_SEVERITY_VALUES.map((severity) => (
                    <SelectItem key={severity} value={severity}>
                      {severityLabel(severity, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-[var(--muted)]">
                {t("issues.filterAssignee")}
              </span>
              <Select
                value={sp.assignee ?? FILTER_ANY}
                onValueChange={(value) => {
                  pushFilters({
                    assignee: value === FILTER_ANY ? undefined : value,
                  });
                }}
              >
                <SelectTrigger className="h-8 min-h-8 w-full sm:min-w-[9.5rem]">
                  <SelectValue placeholder={t("issues.filterAny")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={FILTER_ANY}>
                    {t("issues.filterAny")}
                  </SelectItem>
                  <SelectItem value={ASSIGNEE_UNASSIGNED}>
                    {t("common.unassigned")}
                  </SelectItem>
                  {developers.map((dev) => (
                    <SelectItem key={dev.id} value={dev.id}>
                      {dev.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>
        </div>
      </div>

      {issues.length === 0 ? (
        <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]">
          <div className="space-y-3 px-[var(--row-px)] py-10 text-center">
            <p className="text-sm text-[var(--muted)]">
              {hasAnyListFilter ? t("issues.empty") : t("issues.emptyFirst")}
            </p>
            <div className="flex flex-col items-center justify-center gap-2 sm:flex-row">
              {hasAnyListFilter ? (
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
            const updatedLabel = formatDistanceToNow(
              new Date(issue.updatedAt),
              { addSuffix: true, locale: dateLocale },
            );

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
                          <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                            {issue.code}
                          </span>
                          {issue.title}
                        </IssueTitleLink>
                      }
                      editor={({ close }) => titleEditor(issue, close)}
                    />
                    {statusControl(issue, canStatus)}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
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
                    display={scopeControl(issue, canEditContent)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={2}
                    display={statusControl(issue, canStatus)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={3}
                    display={assigneeControl(issue, canAssign)}
                  />
                  <EditableGridCell
                    rowIndex={rowIndex}
                    colIndex={4}
                    display={
                      <p
                        className="truncate text-xs text-[var(--muted)]"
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
