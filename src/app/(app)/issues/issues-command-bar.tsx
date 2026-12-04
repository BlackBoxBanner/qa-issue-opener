"use client";

import { FormEvent, useState, type Dispatch, type SetStateAction } from "react";
import { Search, X } from "lucide-react";
import { FilterChipButton, FilterChipLink } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/locale-provider";
import { scopeLabel, severityLabel, statusLabel } from "@/i18n/labels";
import type { ActiveDeveloper } from "@/lib/developers";
import { buildIssuesHref, type IssuesFilterBase } from "@/lib/issues-list-href";
import type { IssueViewMode } from "@/lib/issue-timeline";
import {
  ISSUE_SCOPES,
  ISSUE_SEVERITY_VALUES,
  ISSUE_STATUS_VALUES,
  type AppRole,
} from "@/lib/types";
import { IssuesViewSwitcher } from "./issues-view-switcher";

const FILTER_ANY = "__any__";
const ASSIGNEE_UNASSIGNED = "unassigned";
const PAGE_SIZE = 50;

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
  hasAnyListFilter,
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
  hasAnyListFilter: boolean;
  userRole: AppRole;
  developers: ActiveDeveloper[];
}) {
  const t = useT();

  const hasAdvancedFilters = Boolean(
    sp.status || sp.area || sp.severity || sp.assignee || sp.due,
  );
  const [moreOpen, setMoreOpen] = useState(hasAdvancedFilters);
  const [prevAdvanced, setPrevAdvanced] = useState(hasAdvancedFilters);
  if (hasAdvancedFilters !== prevAdvanced) {
    setPrevAdvanced(hasAdvancedFilters);
    if (hasAdvancedFilters) setMoreOpen(true);
  }

  const ownershipFilters = [
    {
      href: buildIssuesHref(filterBase, {
        scope: "needs",
        all: undefined,
        page: undefined,
      }),
      label: t("issues.filterNeedsMe"),
      show: userRole !== "PM",
      active: sp.scope === "needs",
    },
    {
      href: buildIssuesHref(filterBase, {
        scope: undefined,
        status: undefined,
        area: undefined,
        q: undefined,
        severity: undefined,
        assignee: undefined,
        due: undefined,
        sort: undefined,
        all: "1",
        page: undefined,
      }),
      label: t("issues.filterAll"),
      active: !hasAnyListFilter,
    },
    {
      href: buildIssuesHref(filterBase, {
        scope: "mine",
        all: undefined,
        page: undefined,
      }),
      label: t("issues.filterMyIssues"),
      show: userRole === "QA" || userRole === "ADMIN",
      active: sp.scope === "mine",
    },
    {
      href: buildIssuesHref(filterBase, {
        scope: "assigned",
        all: undefined,
        page: undefined,
      }),
      label: t("issues.filterAssignedToMe"),
      show: userRole === "DEVELOPER" || userRole === "ADMIN",
      active: sp.scope === "assigned",
    },
  ];

  const countLabel =
    view === "list" && total > 0
      ? t("issues.toolbarCountRange", {
          from: (page - 1) * PAGE_SIZE + 1,
          to: Math.min(page * PAGE_SIZE, total),
          total,
        })
      : t("issues.toolbarCount", { count: total });

  type ActivePill = { label: string; href: string };
  const activePills: ActivePill[] = [];
  if (sp.q) {
    activePills.push({
      label: t("issues.activeSearch", { q: sp.q }),
      href: buildIssuesHref(filterBase, { q: undefined }),
    });
  }
  if (sp.status) {
    activePills.push({
      label: statusLabel(sp.status, t),
      href: buildIssuesHref(filterBase, { status: undefined }),
    });
  }
  if (sp.area) {
    activePills.push({
      label: scopeLabel(sp.area, t),
      href: buildIssuesHref(filterBase, { area: undefined }),
    });
  }
  if (sp.severity) {
    activePills.push({
      label:
        sp.severity === "unset"
          ? t("issues.severityUnset")
          : severityLabel(sp.severity, t),
      href: buildIssuesHref(filterBase, { severity: undefined }),
    });
  }
  if (sp.assignee) {
    const name =
      sp.assignee === ASSIGNEE_UNASSIGNED
        ? t("common.unassigned")
        : (developers.find((d) => d.id === sp.assignee)?.name ?? sp.assignee);
    activePills.push({
      label: name,
      href: buildIssuesHref(filterBase, { assignee: undefined }),
    });
  }
  if (sp.due) {
    const dueBucketKeys = {
      overdue: "issues.dueBucket.overdue",
      today: "issues.dueBucket.today",
      week: "issues.dueBucket.week",
      later: "issues.dueBucket.later",
      none: "issues.dueBucket.none",
    } as const;
    const key = dueBucketKeys[sp.due as keyof typeof dueBucketKeys];
    activePills.push({
      label: key ? t(key) : sp.due,
      href: buildIssuesHref(filterBase, { due: undefined }),
    });
  }

  const clearAdvancedHref = buildIssuesHref(filterBase, {
    status: undefined,
    area: undefined,
    severity: undefined,
    assignee: undefined,
    due: undefined,
    q: undefined,
  });

  return (
    <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 shadow-sm sm:p-5">
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <form onSubmit={onSearch} className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("issues.searchPlaceholder")}
              aria-label={t("issues.searchPlaceholder")}
              className="pl-9 pr-9 sm:min-h-8 sm:h-8"
            />
            {q.trim() ? (
              <button
                type="button"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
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

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto overscroll-x-contain pb-0.5 [-webkit-overflow-scrolling:touch] sm:flex-wrap sm:overflow-visible sm:pb-0">
            {ownershipFilters
              .filter((f) => f.show !== false)
              .map((f) => (
                <FilterChipLink
                  key={f.href}
                  href={f.href}
                  prefetch
                  active={f.active}
                  className="shrink-0"
                >
                  {f.label}
                </FilterChipLink>
              ))}
            {view === "list" ? (
              <FilterChipLink
                href={buildIssuesHref(filterBase, {
                  sort: sp.sort === "due" ? undefined : "due",
                })}
                prefetch
                active={sp.sort === "due"}
                className="shrink-0"
              >
                {t("issues.sortDue")}
              </FilterChipLink>
            ) : null}
            <FilterChipButton
              active={moreOpen || hasAdvancedFilters}
              dashed
              className="shrink-0"
              onClick={() => setMoreOpen((open) => !open)}
              aria-expanded={moreOpen}
            >
              {moreOpen ? t("issues.hideMoreFilters") : t("issues.moreFilters")}
            </FilterChipButton>
          </div>
          <p className="shrink-0 text-xs text-[var(--muted)]">{countLabel}</p>
        </div>

        {moreOpen ? (
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:grid-cols-5">
            <Select
              value={sp.status ?? FILTER_ANY}
              onValueChange={(value) => {
                pushFilters({
                  status: value === FILTER_ANY ? undefined : value,
                });
              }}
            >
              <SelectTrigger className="w-full sm:min-h-8 sm:h-8">
                <SelectValue placeholder={t("issues.filterStatus")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ANY}>
                  {t("issues.filterStatus")}: {t("issues.filterAny")}
                </SelectItem>
                {ISSUE_STATUS_VALUES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {statusLabel(status, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={sp.area ?? FILTER_ANY}
              onValueChange={(value) => {
                pushFilters({
                  area: value === FILTER_ANY ? undefined : value,
                });
              }}
            >
              <SelectTrigger className="w-full sm:min-h-8 sm:h-8">
                <SelectValue placeholder={t("issues.filterScopeArea")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ANY}>
                  {t("issues.filterScopeArea")}: {t("issues.filterAny")}
                </SelectItem>
                {ISSUE_SCOPES.map((scope) => (
                  <SelectItem key={scope.value} value={scope.value}>
                    {scopeLabel(scope.value, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={sp.severity ?? FILTER_ANY}
              onValueChange={(value) => {
                pushFilters({
                  severity: value === FILTER_ANY ? undefined : value,
                });
              }}
            >
              <SelectTrigger className="w-full sm:min-h-8 sm:h-8">
                <SelectValue placeholder={t("issues.filterSeverity")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ANY}>
                  {t("issues.filterSeverity")}: {t("issues.filterAny")}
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

            <Select
              value={sp.assignee ?? FILTER_ANY}
              onValueChange={(value) => {
                pushFilters({
                  assignee: value === FILTER_ANY ? undefined : value,
                });
              }}
            >
              <SelectTrigger className="w-full sm:min-h-8 sm:h-8">
                <SelectValue placeholder={t("issues.filterAssignee")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ANY}>
                  {t("issues.filterAssignee")}: {t("issues.filterAny")}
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

            <Select
              value={sp.due ?? FILTER_ANY}
              onValueChange={(value) => {
                pushFilters({
                  due: value === FILTER_ANY ? undefined : value,
                });
              }}
            >
              <SelectTrigger className="w-full sm:min-h-8 sm:h-8">
                <SelectValue placeholder={t("issues.filterDue")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ANY}>
                  {t("issues.filterDue")}: {t("issues.filterAny")}
                </SelectItem>
                <SelectItem value="overdue">
                  {t("issues.dueBucket.overdue")}
                </SelectItem>
                <SelectItem value="today">
                  {t("issues.dueBucket.today")}
                </SelectItem>
                <SelectItem value="week">
                  {t("issues.dueBucket.week")}
                </SelectItem>
                <SelectItem value="later">
                  {t("issues.dueBucket.later")}
                </SelectItem>
                <SelectItem value="none">
                  {t("issues.dueBucket.none")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {activePills.length > 0 ? (
          <div className="flex max-w-full flex-wrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:overflow-visible">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
              {t("issues.activeFilters")}
            </span>
            {activePills.map((pill) => (
              <FilterChipLink
                key={pill.href + pill.label}
                href={pill.href}
                prefetch
                dashed
                className="gap-1 pr-1.5"
              >
                {pill.label}
                <X className="h-3 w-3 opacity-70" aria-hidden />
              </FilterChipLink>
            ))}
            {(hasAdvancedFilters || sp.q) && activePills.length > 1 ? (
              <FilterChipLink href={clearAdvancedHref} prefetch dashed>
                {t("issues.clearAdvancedFilters")}
              </FilterChipLink>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
