"use client";

import {
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import { useT } from "@/i18n/locale-provider";
import { scopeLabel, severityLabel, statusLabel } from "@/i18n/labels";
import type { ActiveDeveloper } from "@/lib/developers";
import { ASSIGNEE_UNASSIGNED, SEVERITY_UNSET } from "@/lib/issue-list-filters";
import { buildIssuesHref, type IssuesFilterBase } from "@/lib/issues-list-href";
import type { IssueViewMode } from "@/lib/issue-timeline";
import {
  ISSUE_SCOPES,
  ISSUE_SEVERITY_VALUES,
  ISSUE_STATUS_VALUES,
  type AppRole,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  IssuesMultiFilterField,
  type MultiFilterOption,
} from "./issues-multi-filter-field";
import { IssuesViewSwitcher } from "./issues-view-switcher";

const PAGE_SIZE = 50;
const DUE_BUCKETS = ["overdue", "today", "week", "later", "none"] as const;

type Sp = {
  scope?: string;
  status?: string;
  area?: string;
  q?: string;
  severity?: string;
  assignee?: string;
  due?: string;
  sort?: string;
};

type ShowScope = "all" | "needs" | "mine" | "assigned";

function resolveShowScope(sp: Sp, role: AppRole): ShowScope {
  if (sp.scope === "mine") return "mine";
  if (sp.scope === "assigned") return "assigned";
  if (sp.scope === "needs" && role !== "PM") return "needs";
  return "all";
}

export function IssuesCommandBar({
  filterBase,
  sp,
  view,
  total,
  page,
  q,
  setQ,
  onSearch,
  pushFilters,
  userRole,
  developers,
}: {
  filterBase: IssuesFilterBase;
  sp: Sp;
  view: IssueViewMode;
  total: number;
  page: number;
  q: string;
  setQ: Dispatch<SetStateAction<string>>;
  onSearch: (e: FormEvent) => void;
  pushFilters: (overrides: Record<string, string | undefined>) => void;
  userRole: AppRole;
  developers: ActiveDeveloper[];
}) {
  const t = useT();
  const router = useRouter();
  const showScope = resolveShowScope(sp, userRole);
  const [openFilterField, setOpenFilterField] = useState<string | null>(null);

  const hasNarrowFilters = Boolean(
    sp.status || sp.area || sp.severity || sp.assignee || sp.due,
  );
  const hasClearableNarrow = hasNarrowFilters || Boolean(sp.q);

  const countLabel =
    view === "list" && total > 0
      ? t("issues.toolbarCountRange", {
          from: (page - 1) * PAGE_SIZE + 1,
          to: Math.min(page * PAGE_SIZE, total),
          total,
        })
      : t("issues.toolbarCount", { count: total });

  const countLiveRef = useRef<HTMLParagraphElement>(null);
  const skipCountAnnounce = useRef(true);
  useEffect(() => {
    if (skipCountAnnounce.current) {
      skipCountAnnounce.current = false;
      return;
    }
    if (countLiveRef.current) {
      countLiveRef.current.textContent = countLabel;
    }
  }, [countLabel]);

  const statusOptions: MultiFilterOption[] = useMemo(
    () =>
      ISSUE_STATUS_VALUES.map((status) => ({
        value: status,
        label: statusLabel(status, t),
        searchKey: statusLabel(status, t),
      })),
    [t],
  );

  const areaOptions: MultiFilterOption[] = useMemo(
    () =>
      ISSUE_SCOPES.map((scope) => ({
        value: scope.value,
        label: scopeLabel(scope.value, t),
        searchKey: scopeLabel(scope.value, t),
      })),
    [t],
  );

  const severityOptions: MultiFilterOption[] = useMemo(
    () => [
      {
        value: SEVERITY_UNSET,
        label: t("issues.severityUnset"),
        searchKey: t("issues.severityUnset"),
      },
      ...ISSUE_SEVERITY_VALUES.map((severity) => ({
        value: severity,
        label: severityLabel(severity, t),
        searchKey: severityLabel(severity, t),
      })),
    ],
    [t],
  );

  const assigneeOptions: MultiFilterOption[] = useMemo(
    () => [
      {
        value: ASSIGNEE_UNASSIGNED,
        label: t("common.unassigned"),
        searchKey: t("common.unassigned"),
      },
      ...developers.map((dev) => ({
        value: dev.id,
        label: dev.name,
        searchKey: dev.name,
      })),
    ],
    [developers, t],
  );

  const dueOptions: MultiFilterOption[] = useMemo(
    () =>
      DUE_BUCKETS.map((bucket) => ({
        value: bucket,
        label: t(`issues.dueBucket.${bucket}`),
        searchKey: t(`issues.dueBucket.${bucket}`),
      })),
    [t],
  );

  function onShowScopeChange(next: string) {
    const scope = next as ShowScope;
    if (scope === "all") {
      pushFilters({ scope: undefined, all: "1" });
      return;
    }
    pushFilters({ scope, all: undefined });
  }

  function clearNarrowFilters() {
    pushFilters({
      status: undefined,
      area: undefined,
      severity: undefined,
      assignee: undefined,
      due: undefined,
      q: undefined,
    });
    setQ("");
  }

  const showSegments: Array<{
    value: ShowScope;
    label: string;
    show: boolean;
  }> = [
    {
      value: "needs",
      label: t("issues.filterNeedsMe"),
      show: userRole !== "PM",
    },
    { value: "all", label: t("issues.filterAll"), show: true },
    {
      value: "mine",
      label: t("issues.filterMyIssues"),
      show: userRole === "QA" || userRole === "ADMIN",
    },
    {
      value: "assigned",
      label: t("issues.filterAssignedToMe"),
      show: userRole === "DEVELOPER" || userRole === "ADMIN",
    },
  ];

  return (
    <search
      aria-label={t("issues.filtersLandmark")}
      className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 shadow-sm sm:p-5"
    >
      <div className="space-y-4">
        <fieldset className="min-w-0 space-y-2 border-0 p-0">
          <legend className="text-[13px] font-semibold text-[var(--ink)]">
            {t("issues.filtersGroupFind")}
          </legend>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <form onSubmit={onSearch} className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("issues.searchPlaceholder")}
                aria-label={t("issues.searchPlaceholder")}
                className="pl-9 pr-9"
              />
              {q.trim() ? (
                <button
                  type="button"
                  className="absolute right-2 top-1/2 flex h-8 w-8 min-h-8 min-w-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:text-[var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25"
                  aria-label={t("issues.clearSearch")}
                  onClick={() => {
                    setQ("");
                    pushFilters({ q: undefined });
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </form>
            <IssuesViewSwitcher filterBase={filterBase} activeView={view} />
          </div>
        </fieldset>

        <fieldset className="min-w-0 space-y-2 border-0 p-0">
          <legend className="text-[13px] font-semibold text-[var(--ink)]">
            {t("issues.filtersGroupShow")}
          </legend>
          <SegmentedControl
            value={showScope}
            onValueChange={onShowScopeChange}
            className="grid w-full grid-cols-2 sm:inline-grid sm:w-auto sm:auto-cols-[minmax(0,1fr)] sm:grid-flow-col"
            aria-label={t("issues.filtersGroupShow")}
          >
            {showSegments
              .filter((segment) => segment.show)
              .map((segment) => (
                <SegmentedControlItem
                  key={segment.value}
                  value={segment.value}
                  className="min-h-[var(--control-h)] flex-1 sm:flex-none"
                >
                  {segment.label}
                </SegmentedControlItem>
              ))}
          </SegmentedControl>
        </fieldset>

        <fieldset className="min-w-0 space-y-2 border-0 p-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <legend className="text-[13px] font-semibold text-[var(--ink)]">
              {t("issues.filtersGroupNarrow")}
            </legend>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              {view === "list" ? (
                <Button
                  type="button"
                  variant={sp.sort === "due" ? "default" : "secondary"}
                  size="sm"
                  className="min-h-[var(--control-h)]"
                  aria-pressed={sp.sort === "due"}
                  onClick={() =>
                    router.push(
                      buildIssuesHref(filterBase, {
                        sort: sp.sort === "due" ? undefined : "due",
                      }),
                    )
                  }
                >
                  {t("issues.sortDue")}
                </Button>
              ) : null}
              <p
                ref={countLiveRef}
                className="text-xs text-[var(--muted)]"
                aria-live="polite"
                aria-atomic="true"
              >
                {countLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
            <IssuesMultiFilterField
              fieldId="issues-filter-status"
              fieldLabel={t("issues.filterStatus")}
              paramKey="status"
              value={sp.status}
              options={statusOptions}
              pushFilters={pushFilters}
              open={openFilterField === "status"}
              onOpenChange={(open) =>
                setOpenFilterField(open ? "status" : null)
              }
            />
            <IssuesMultiFilterField
              fieldId="issues-filter-area"
              fieldLabel={t("issues.filterScopeArea")}
              paramKey="area"
              value={sp.area}
              options={areaOptions}
              pushFilters={pushFilters}
              open={openFilterField === "area"}
              onOpenChange={(open) => setOpenFilterField(open ? "area" : null)}
            />
            <IssuesMultiFilterField
              fieldId="issues-filter-severity"
              fieldLabel={t("issues.filterSeverity")}
              paramKey="severity"
              value={sp.severity}
              options={severityOptions}
              pushFilters={pushFilters}
              open={openFilterField === "severity"}
              onOpenChange={(open) =>
                setOpenFilterField(open ? "severity" : null)
              }
            />
            <IssuesMultiFilterField
              fieldId="issues-filter-assignee"
              fieldLabel={t("issues.filterAssignee")}
              paramKey="assignee"
              value={sp.assignee}
              options={assigneeOptions}
              pushFilters={pushFilters}
              searchable
              open={openFilterField === "assignee"}
              onOpenChange={(open) =>
                setOpenFilterField(open ? "assignee" : null)
              }
            />
            <IssuesMultiFilterField
              fieldId="issues-filter-due"
              fieldLabel={t("issues.filterDue")}
              paramKey="due"
              value={sp.due}
              options={dueOptions}
              pushFilters={pushFilters}
              open={openFilterField === "due"}
              onOpenChange={(open) => setOpenFilterField(open ? "due" : null)}
            />
            {hasClearableNarrow ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn(
                  "min-h-[var(--control-h)] self-stretch sm:self-auto",
                )}
                onClick={clearNarrowFilters}
              >
                {t("issues.clearAdvancedFilters")}
              </Button>
            ) : null}
          </div>
        </fieldset>
      </div>
    </search>
  );
}
