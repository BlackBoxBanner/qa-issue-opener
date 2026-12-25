"use client";

import {
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import { ProjectSubNav } from "@/components/project-sub-nav";
import {
  EditableGrid,
  EditableGridCell,
  EditableGridHeader,
  EditableGridRow,
  GridSelectControl,
  GridTextEditor,
  InlineEditable,
} from "@/components/editable-grid";
import { useT } from "@/i18n/locale-provider";
import {
  mapApiError,
  testCasePlatformLabel,
  testCasePriorityLabel,
  testCaseStatusLabel,
} from "@/i18n/labels";
import {
  TEST_CASE_PLATFORM_VALUES,
  TEST_CASE_PRIORITY_VALUES,
  TEST_CASE_STATUS_VALUES,
  type AppRole,
  type AppTestCasePriority,
  type AppTestCaseStatus,
} from "@/lib/types";
import { canManageTestCases } from "@/lib/permissions";
import { buttonVariants } from "@/components/ui/button";
import { FilterChipButton, FilterChipLink } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";

const GRID_COLS =
  "grid-cols-[minmax(0,1fr)_minmax(7.5rem,10rem)_8.5rem_6.5rem_7.5rem]";

export type TestCaseListItem = {
  id: string;
  code: string;
  title: string;
  suite: string;
  status: string;
  priority: string;
  platform: string;
  testedAt: string | null;
  updatedAt: string;
};

function buildFilterHref(
  basePath: string,
  base: Record<string, string | undefined>,
  overrides: Record<string, string | undefined> = {},
) {
  const params = new URLSearchParams();
  const merged = { ...base, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function formatTestedAt(value: string | null, neverLabel: string) {
  if (!value) return neverLabel;
  try {
    return format(parseISO(value), "dd/MM/yyyy");
  } catch {
    return neverLabel;
  }
}

function toDateInput(value: string | null) {
  if (!value) return "";
  try {
    return format(parseISO(value), "yyyy-MM-dd");
  } catch {
    return "";
  }
}

function normalizeTestedAtInput(raw: string): string | null {
  const next = raw.trim();
  if (!next) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(next)) return next;
  const slash = next.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const d = Number(slash[1]);
    const m = Number(slash[2]);
    const y = Number(slash[3]);
    return `${y.toString().padStart(4, "0")}-${m.toString().padStart(2, "0")}-${d.toString().padStart(2, "0")}`;
  }
  return next;
}

/** Single-click navigates; double-click can open an editor without racing navigation. */
function CaseTitleLink({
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

export function TestCasesLoadingFallback() {
  const t = useT();
  return <PageLoading label={t("testCases.loading")} rows={5} />;
}

export function TestCasesListClient({
  project,
  testCases: initialRows,
  total,
  page,
  totalPages,
  hasPrev,
  hasNext,
  suites,
  filterBase,
  sp,
  userRole,
}: {
  testCases: TestCaseListItem[];
  total: number;
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  suites: string[];
  filterBase: {
    status?: string;
    suite?: string;
    priority?: string;
    platform?: string;
    q?: string;
  };
  sp: {
    status?: string;
    suite?: string;
    priority?: string;
    platform?: string;
    q?: string;
  };
  project?: { id: string; key: string; name: string };
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const basePath = project ? `/projects/${project.id}/test-cases` : "/test-cases";
  const newHref = project
    ? `/test-cases/new?project=${project.id}&returnTo=${encodeURIComponent(basePath)}`
    : "/test-cases/new";
  const detailHref = (id: string) =>
    project ? `/test-cases/${id}?project=${project.id}` : `/test-cases/${id}`;
  const canManage = canManageTestCases(userRole);
  const [q, setQ] = useState(sp.q ?? "");
  const [prevSpQ, setPrevSpQ] = useState(sp.q);
  const [rows, setRows] = useState(initialRows);
  const [prevInitialRows, setPrevInitialRows] = useState(initialRows);
  const hasExtraFilters = Boolean(sp.suite || sp.priority || sp.platform);
  const [moreOpen, setMoreOpen] = useState(hasExtraFilters);
  const [prevExtraFilters, setPrevExtraFilters] = useState(hasExtraFilters);

  if (initialRows !== prevInitialRows) {
    setPrevInitialRows(initialRows);
    setRows(initialRows);
  }
  if (sp.q !== prevSpQ) {
    setPrevSpQ(sp.q);
    setQ(sp.q ?? "");
  }
  if (hasExtraFilters !== prevExtraFilters) {
    setPrevExtraFilters(hasExtraFilters);
    if (hasExtraFilters) setMoreOpen(true);
  }

  const hasActiveFilters = Boolean(
    sp.status || sp.suite || sp.priority || sp.platform || sp.q,
  );

  const from = total === 0 ? 0 : (page - 1) * 50 + 1;
  const to = Math.min(page * 50, total);
  const suiteOptions = useMemo(() => suites, [suites]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    router.push(
      buildFilterHref(basePath, filterBase, {
        q: q.trim() || undefined,
        page: undefined,
      }),
    );
  }

  function patchRow(id: string, patch: Partial<TestCaseListItem>) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  }

  async function saveFields(
    row: TestCaseListItem,
    body: Record<string, unknown>,
    optimistic: Partial<TestCaseListItem>,
  ) {
    const previous = { ...row };
    patchRow(row.id, {
      ...optimistic,
      updatedAt: new Date().toISOString(),
    });
    try {
      const res = await fetch(`/api/test-cases/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        patchRow(row.id, previous);
        toast.error(
          mapApiError(
            typeof data.error === "string" ? data.error : "Update failed",
            t,
          ),
        );
        return false;
      }
      const data = await res.json();
      if (data.testCase) {
        patchRow(row.id, {
          code: data.testCase.code ?? row.code,
          title: data.testCase.title ?? row.title,
          suite: data.testCase.suite ?? row.suite,
          status: data.testCase.status ?? row.status,
          priority: data.testCase.priority ?? row.priority,
          platform: data.testCase.platform ?? row.platform,
          testedAt: data.testCase.testedAt ?? null,
          updatedAt: data.testCase.updatedAt ?? new Date().toISOString(),
        });
      }
      toast.success(t("toasts.testCaseUpdated"));
      router.refresh();
      return true;
    } catch {
      patchRow(row.id, previous);
      toast.error(t("errors.updateFailed"));
      return false;
    }
  }

  function titleEditor(row: TestCaseListItem, close: () => void) {
    return (
      <GridTextEditor
        value={row.title}
        minLength={1}
        maxLength={200}
        onCancel={close}
        onSave={async (next) => {
          const ok = await saveFields(row, { title: next }, { title: next });
          if (ok) close();
        }}
      />
    );
  }

  function codeEditor(row: TestCaseListItem, close: () => void) {
    return (
      <GridTextEditor
        value={row.code}
        minLength={1}
        maxLength={80}
        className="font-mono text-xs"
        onCancel={close}
        onSave={async (next) => {
          const ok = await saveFields(row, { code: next }, { code: next });
          if (ok) close();
        }}
      />
    );
  }

  function suiteEditor(row: TestCaseListItem, close: () => void) {
    return (
      <GridTextEditor
        value={row.suite}
        minLength={1}
        maxLength={80}
        onCancel={close}
        onSave={async (next) => {
          const ok = await saveFields(row, { suite: next }, { suite: next });
          if (ok) close();
        }}
      />
    );
  }

  function statusControl(row: TestCaseListItem, editable: boolean) {
    const current = row.status as AppTestCaseStatus;
    if (!editable) {
      return <StatusBadge status={current} kind="testCase" />;
    }
    return (
      <GridSelectControl
        value={current}
        onSave={async (next) => {
          await saveFields(row, { status: next }, { status: next });
        }}
        options={TEST_CASE_STATUS_VALUES.map((value) => ({
          value,
          label: <StatusBadge status={value} kind="testCase" />,
          textValue: testCaseStatusLabel(value, t),
        }))}
      />
    );
  }

  function priorityControl(row: TestCaseListItem, editable: boolean) {
    const current = row.priority as AppTestCasePriority;
    if (!editable) {
      return (
        <span className="text-sm text-[var(--muted)]">
          {testCasePriorityLabel(current, t)}
        </span>
      );
    }
    return (
      <GridSelectControl
        value={current}
        onSave={async (next) => {
          await saveFields(row, { priority: next }, { priority: next });
        }}
        options={TEST_CASE_PRIORITY_VALUES.map((value) => ({
          value,
          label: testCasePriorityLabel(value, t),
          textValue: testCasePriorityLabel(value, t),
        }))}
      />
    );
  }

  function testedEditor(row: TestCaseListItem, close: () => void) {
    return (
      <GridTextEditor
        value={toDateInput(row.testedAt)}
        maxLength={10}
        className="font-mono text-xs"
        onCancel={close}
        onSave={async (next) => {
          const normalized = normalizeTestedAtInput(next);
          const ok = await saveFields(
            row,
            { testedAt: normalized },
            {
              testedAt: normalized
                ? new Date(`${normalized}T00:00:00.000Z`).toISOString()
                : null,
            },
          );
          if (ok) close();
        }}
      />
    );
  }

  function codeMeta(row: TestCaseListItem) {
    return (
      <div className="mt-1 min-w-0 text-xs text-[var(--muted)]">
        <InlineEditable
          editable={canManage}
          editOnDoubleClick
          display={
            <span className="font-mono" title={t("testCases.editCodeHint")}>
              {row.code}
            </span>
          }
          editor={({ close }) => codeEditor(row, close)}
        />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <PageHeader
        eyebrow={project ? `${project.key} · ${project.name}` : undefined}
        title={t("testCases.title")}
        description={t("testCases.subtitle")}
        actions={
          canManage ? (
            <Link
              href={newHref}
              className={cn(buttonVariants(), "w-full shrink-0 sm:w-auto")}
            >
              {t("testCases.newCase")}
            </Link>
          ) : null
        }
      />

      {project ? (
        <ProjectSubNav projectId={project.id} active="test_cases" />
      ) : null}

      {!canManage ? (
        <p className="text-sm text-[var(--muted)]">
          {t("testCases.readOnlyHint")}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-3">
        <form onSubmit={onSearch} className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("testCases.searchPlaceholder")}
            aria-label={t("testCases.searchPlaceholder")}
            className="h-8 min-h-8 pl-9 pr-9"
          />
          {q.trim() ? (
            <button
              type="button"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
              aria-label={t("testCases.clearFilters")}
              onClick={() => {
                setQ("");
                router.push(
                  buildFilterHref(basePath, filterBase, {
                    q: undefined,
                    page: undefined,
                  }),
                );
              }}
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </form>

        <div className="-mx-1 flex flex-wrap items-center gap-1 px-1">
          <FilterChipLink
            href={buildFilterHref(basePath, filterBase, {
              status: undefined,
              page: undefined,
            })}
            active={!sp.status}
          >
            {t("testCases.filterAll")}
          </FilterChipLink>
          {TEST_CASE_STATUS_VALUES.map((status) => (
            <FilterChipLink
              key={status}
              href={buildFilterHref(basePath, filterBase, { status, page: undefined })}
              active={sp.status === status}
            >
              {testCaseStatusLabel(status, t)}
            </FilterChipLink>
          ))}
          <FilterChipButton
            active={moreOpen || hasExtraFilters}
            dashed
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
          >
            {moreOpen
              ? t("testCases.hideMoreFilters")
              : t("testCases.moreFilters")}
          </FilterChipButton>
        </div>

        {moreOpen ? (
          <div className="flex flex-col gap-2">
            <div className="-mx-1 flex flex-wrap items-center gap-1 px-1">
              <span className="px-1 text-[12px] font-medium text-[var(--muted)]">
                {t("testCases.colPriority")}
              </span>
              <FilterChipLink
                href={buildFilterHref(basePath, filterBase, {
                  priority: undefined,
                  page: undefined,
                })}
                active={!sp.priority}
                dashed
              >
                {t("testCases.filterAny")}
              </FilterChipLink>
              {TEST_CASE_PRIORITY_VALUES.map((priority) => (
                <FilterChipLink
                  key={priority}
                  href={buildFilterHref(basePath, filterBase, {
                    priority,
                    page: undefined,
                  })}
                  active={sp.priority === priority}
                  dashed
                >
                  {testCasePriorityLabel(priority, t)}
                </FilterChipLink>
              ))}
            </div>
            <div className="-mx-1 flex flex-wrap items-center gap-1 px-1">
              <span className="px-1 text-[12px] font-medium text-[var(--muted)]">
                {t("testCases.platformLabel")}
              </span>
              <FilterChipLink
                href={buildFilterHref(basePath, filterBase, {
                  platform: undefined,
                  page: undefined,
                })}
                active={!sp.platform}
                dashed
              >
                {t("testCases.filterAny")}
              </FilterChipLink>
              {TEST_CASE_PLATFORM_VALUES.map((platform) => (
                <FilterChipLink
                  key={platform}
                  href={buildFilterHref(basePath, filterBase, {
                    platform,
                    page: undefined,
                  })}
                  active={sp.platform === platform}
                  dashed
                >
                  {testCasePlatformLabel(platform, t)}
                </FilterChipLink>
              ))}
            </div>
            {suiteOptions.length > 0 ? (
              <div className="-mx-1 flex flex-wrap items-center gap-1 px-1">
                <span className="px-1 text-[12px] font-medium text-[var(--muted)]">
                  {t("testCases.colSuite")}
                </span>
                <FilterChipLink
                  href={buildFilterHref(basePath, filterBase, {
                    suite: undefined,
                    page: undefined,
                  })}
                  active={!sp.suite}
                  dashed
                >
                  {t("testCases.suiteAll")}
                </FilterChipLink>
                {suiteOptions.map((suite) => (
                  <FilterChipLink
                    key={suite}
                    href={buildFilterHref(basePath, filterBase, {
                      suite,
                      page: undefined,
                    })}
                    active={sp.suite === suite}
                    dashed
                  >
                    {suite}
                  </FilterChipLink>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <div className="space-y-3 rounded-[var(--radius-panel)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 px-6 py-10 text-center">
          <p className="text-[13px] text-[var(--muted)]">
            {hasActiveFilters
              ? t("testCases.emptyFiltered")
              : t("testCases.empty")}
          </p>
          {hasActiveFilters ? (
            <Link
              href={basePath}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              {t("testCases.clearFilters")}
            </Link>
          ) : null}
        </div>
      ) : (
        <EditableGrid rowCount={rows.length} colCount={5}>
          <EditableGridHeader className={GRID_COLS}>
            <span>{t("testCases.colTitle")}</span>
            <span>{t("testCases.colSuite")}</span>
            <span>{t("testCases.colStatus")}</span>
            <span>{t("testCases.colPriority")}</span>
            <span>{t("testCases.colTested")}</span>
          </EditableGridHeader>

          {rows.map((row, rowIndex) => (
            <EditableGridRow key={row.id}>
              <div className="space-y-2.5 px-[var(--row-px)] py-3 lg:hidden">
                <div className="flex items-start justify-between gap-3">
                  <InlineEditable
                    className="min-w-0 flex-1"
                    editable={canManage}
                    editOnDoubleClick
                    display={
                      <CaseTitleLink
                        href={detailHref(row.id)}
                        className="text-sm font-medium leading-snug text-[var(--ink)]"
                        title={
                          canManage ? t("testCases.editTitleHint") : undefined
                        }
                        delayNav={canManage}
                      >
                        {row.title}
                      </CaseTitleLink>
                    }
                    editor={({ close }) => titleEditor(row, close)}
                  />
                  {statusControl(row, canManage)}
                </div>
                {codeMeta(row)}
                <div className="flex flex-wrap items-center gap-1.5">
                  <InlineEditable
                    editable={canManage}
                    editOnDoubleClick
                    display={
                      <span className="text-xs text-[var(--muted)]">
                        {row.suite}
                      </span>
                    }
                    editor={({ close }) => suiteEditor(row, close)}
                  />
                  {priorityControl(row, canManage)}
                  <InlineEditable
                    editable={canManage}
                    editOnDoubleClick
                    display={
                      <span className="text-xs text-[var(--muted)]">
                        {formatTestedAt(
                          row.testedAt,
                          t("testCases.neverTested"),
                        )}
                      </span>
                    }
                    editor={({ close }) => testedEditor(row, close)}
                  />
                </div>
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
                  editable={canManage}
                  editOnDoubleClick
                  display={
                    <div className="min-w-0">
                      <CaseTitleLink
                        href={detailHref(row.id)}
                        className="block truncate font-medium text-[var(--ink)] hover:underline"
                        title={
                          canManage ? t("testCases.editTitleHint") : undefined
                        }
                        delayNav={canManage}
                      >
                        {row.title}
                      </CaseTitleLink>
                      {codeMeta(row)}
                    </div>
                  }
                  editor={({ close }) => titleEditor(row, close)}
                />
                <EditableGridCell
                  rowIndex={rowIndex}
                  colIndex={1}
                  editable={canManage}
                  editOnDoubleClick
                  display={
                    <span
                      className="text-sm text-[var(--muted)]"
                      title={
                        canManage ? t("testCases.editSuiteHint") : undefined
                      }
                    >
                      {row.suite}
                    </span>
                  }
                  editor={({ close }) => suiteEditor(row, close)}
                />
                <EditableGridCell
                  rowIndex={rowIndex}
                  colIndex={2}
                  display={statusControl(row, canManage)}
                />
                <EditableGridCell
                  rowIndex={rowIndex}
                  colIndex={3}
                  display={priorityControl(row, canManage)}
                />
                <EditableGridCell
                  rowIndex={rowIndex}
                  colIndex={4}
                  editable={canManage}
                  editOnDoubleClick
                  display={
                    <p
                      className="truncate text-xs text-[var(--muted)]"
                      title={formatTestedAt(
                        row.testedAt,
                        t("testCases.neverTested"),
                      )}
                    >
                      {formatTestedAt(row.testedAt, t("testCases.neverTested"))}
                    </p>
                  }
                  editor={({ close }) => testedEditor(row, close)}
                />
              </div>
            </EditableGridRow>
          ))}
        </EditableGrid>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2 text-sm">
          <p className="text-[var(--muted)]">
            {t("common.showingRangeOf", {
              from: String(from),
              to: String(to),
              total: String(total),
            })}
          </p>
          <div className="flex gap-2">
            {hasPrev ? (
              <Link
                href={buildFilterHref(basePath, filterBase, { page: String(page - 1) })}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                )}
              >
                {t("common.previous")}
              </Link>
            ) : null}
            {hasNext ? (
              <Link
                href={buildFilterHref(basePath, filterBase, { page: String(page + 1) })}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                )}
              >
                {t("common.next")}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
