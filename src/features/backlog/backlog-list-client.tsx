"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Bug,
  FolderPlus,
  Layers,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { ProjectSubNav } from "@/components/project-sub-nav";
import {
  ProjectSwitcher,
  type ProjectSwitcherOption,
} from "@/components/project-switcher";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  IssuesMultiFilterField,
  type MultiFilterOption,
} from "@/features/issues/issues-multi-filter-field";
import { useT } from "@/i18n/locale-provider";
import { localizedIssueScopes, mapApiError, statusLabel } from "@/i18n/labels";
import { backlogListPath } from "@/lib/backlog-list-where";
import {
  backlogPlanningState,
  type BacklogPlanningState,
} from "@/lib/backlog-progress";
import { STORY_POINT_VALUES } from "@/lib/backlog-rank";
import {
  BACKLOG_GROUP_VALUES,
  BACKLOG_SORT_VALUES,
  EPIC_NONE_KEY,
  RELEASE_NONE_KEY,
  SCOPE_NONE_KEY,
  buildBacklogLanes,
  groupBacklogItems,
  type BacklogBoardGroupBy,
  type BacklogGroupBy,
  type BacklogLaneBy,
  type BacklogPlanningFilter,
  type BacklogReleaseOption,
  type BacklogSort,
  type BacklogSprintOption,
  type BacklogViewMode,
} from "@/lib/backlog-views";
import {
  ASSIGNEE_UNASSIGNED,
  SEVERITY_UNSET,
  parseSearchParamTokens,
} from "@/lib/issue-list-filters";
import { WORK_SEVERITY_VALUES, type WorkSeverity } from "@/lib/severity";
import {
  canCreateBacklogItem,
  canManageEpics,
  canReorderBacklog,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
  ISSUE_STATUSES,
  type AppIssueScope,
  type AppIssueStatus,
  type AppRole,
} from "@/lib/types";
import { BacklogViewSwitcher } from "./backlog-view-switcher";
import {
  BacklogBoardView,
  BacklogCardsView,
  BacklogLanesView,
  BacklogTableView,
} from "./backlog-views";
import type {
  BacklogEpicRef,
  BacklogKind,
  BacklogListItem,
  BacklogPerson,
  BacklogProject,
} from "./backlog-types";

type KindFilter = "all" | BacklogKind;

const NONE = "__none__";

export function BacklogListClient({
  project,
  projects = [],
  items,
  epics,
  releases = [],
  sprints = [],
  assignees = [],
  kindFilter,
  planningFilter = "",
  epicFilter = "",
  releaseFilter = "",
  statusFilter = "",
  severityFilter = "",
  assigneeFilter = "",
  scopeFilter = "",
  query = "",
  sort = "rank",
  groupBy = "none",
  view = "table",
  laneBy = "sprint",
  total,
  userRole,
}: {
  project: BacklogProject;
  projects?: ProjectSwitcherOption[];
  items: BacklogListItem[];
  epics: BacklogEpicRef[];
  releases?: BacklogReleaseOption[];
  sprints?: BacklogSprintOption[];
  assignees?: BacklogPerson[];
  kindFilter: KindFilter;
  planningFilter?: string;
  epicFilter?: string;
  releaseFilter?: string;
  statusFilter?: string;
  severityFilter?: string;
  assigneeFilter?: string;
  scopeFilter?: string;
  query?: string;
  sort?: BacklogSort;
  groupBy?: BacklogGroupBy;
  view?: BacklogViewMode;
  laneBy?: BacklogLaneBy;
  total: number;
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const canReorder = canReorderBacklog(userRole);
  const canEpics = canManageEpics(userRole);
  const canCreateBug = canCreateBacklogItem(userRole, "BUG");
  const canCreatePbi = canCreateBacklogItem(userRole, "PBI");

  const [epicList, setEpicList] = useState<BacklogEpicRef[]>(epics);
  const [epicTitle, setEpicTitle] = useState("");
  const [showManageEpics, setShowManageEpics] = useState(false);
  const [editingEpicId, setEditingEpicId] = useState<string | null>(null);
  const [editingEpicTitle, setEditingEpicTitle] = useState("");

  const [showNewPbi, setShowNewPbi] = useState(false);
  const [pbiError, setPbiError] = useState<string | null>(null);
  const [pbiTitle, setPbiTitle] = useState("");
  const [pbiDescription, setPbiDescription] = useState("");
  const [pbiUserStory, setPbiUserStory] = useState("");
  const [pbiFunctionalRequirements, setPbiFunctionalRequirements] =
    useState("");
  const [pbiAcceptanceCriteria, setPbiAcceptanceCriteria] = useState("");
  const [pbiNonFunctionalRequirements, setPbiNonFunctionalRequirements] =
    useState("");
  const [pbiOutOfScope, setPbiOutOfScope] = useState("");
  const [pbiPoints, setPbiPoints] = useState("");
  const [pbiEffortMinutes, setPbiEffortMinutes] = useState("");
  const [pbiSeverity, setPbiSeverity] = useState("");
  const [pbiScope, setPbiScope] = useState<AppIssueScope | "">("");
  const [pbiMediaUrls, setPbiMediaUrls] = useState<string[]>([""]);
  const [pbiEpicId, setPbiEpicId] = useState("");
  const [inlineEpicOpen, setInlineEpicOpen] = useState(false);
  const [inlineEpicTitle, setInlineEpicTitle] = useState("");

  const [searchText, setSearchText] = useState(query);
  const [pending, setPending] = useState(false);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(),
  );

  // Keep local epic list synced when server props refresh
  const mergedEpics = useMemo(() => {
    const map = new Map<string, BacklogEpicRef>();
    for (const ep of epics) map.set(ep.id, ep);
    for (const ep of epicList) {
      if (!map.has(ep.id)) map.set(ep.id, ep);
    }
    return [...map.values()];
  }, [epics, epicList]);

  const openEpics = useMemo(
    () => mergedEpics.filter((ep) => ep.status !== "CLOSED"),
    [mergedEpics],
  );

  const summary = useMemo(() => {
    let pbiCount = 0;
    let bugCount = 0;
    let pointsSum = 0;
    let doneCount = 0;
    let needsActionCount = 0;
    for (const item of items) {
      if (item.kind === "PBI") {
        pbiCount += 1;
        if (item.storyPoints != null) pointsSum += item.storyPoints;
      } else {
        bugCount += 1;
      }
      const state = backlogPlanningState({
        sprintId: item.sprintId,
        sprintCompletedId: item.sprintCompletedId,
        taskStatuses: item.taskStatuses ?? [],
        totalTaskCount: item.taskCount,
        status: item.status,
      });
      if (state === "done") {
        doneCount += 1;
      } else {
        needsActionCount += 1;
      }
    }
    return { pbiCount, bugCount, pointsSum, doneCount, needsActionCount };
  }, [items]);

  const currentFilterState = useMemo(
    () => ({
      kind: kindFilter === "all" ? undefined : kindFilter,
      planning: planningFilter || undefined,
      status: statusFilter || undefined,
      severity: severityFilter || undefined,
      assignee: assigneeFilter || undefined,
      scope: scopeFilter || undefined,
      epic: epicFilter || undefined,
      release: releaseFilter || undefined,
      q: query || undefined,
      sort: sort === "rank" ? undefined : sort,
      groupBy: groupBy === "none" ? undefined : groupBy,
      view: view === "table" ? undefined : view,
      laneBy: laneBy === "sprint" ? undefined : laneBy,
    }),
    [
      kindFilter,
      planningFilter,
      statusFilter,
      severityFilter,
      assigneeFilter,
      scopeFilter,
      epicFilter,
      releaseFilter,
      query,
      sort,
      groupBy,
      view,
      laneBy,
    ],
  );

  function buildHref(overrides: Record<string, string | undefined>) {
    return backlogListPath(project.id, {
      ...currentFilterState,
      ...overrides,
    });
  }

  function pushFilters(overrides: Record<string, string | undefined>) {
    router.push(buildHref(overrides));
  }

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (kindFilter !== "all") count += 1;
    if (planningFilter) count += 1;
    count += parseSearchParamTokens(statusFilter).length;
    count += parseSearchParamTokens(severityFilter).length;
    count += parseSearchParamTokens(assigneeFilter).length;
    count += parseSearchParamTokens(scopeFilter).length;
    count += parseSearchParamTokens(epicFilter).length;
    count += parseSearchParamTokens(releaseFilter).length;
    if (query.trim()) count += 1;
    return count;
  }, [
    kindFilter,
    planningFilter,
    statusFilter,
    severityFilter,
    assigneeFilter,
    scopeFilter,
    epicFilter,
    releaseFilter,
    query,
  ]);

  const canReorderHere =
    canReorder &&
    view === "table" &&
    groupBy === "none" &&
    sort === "rank" &&
    planningFilter !== "in_sprint" &&
    planningFilter !== "done";

  const statusOptions: MultiFilterOption[] = useMemo(
    () =>
      ISSUE_STATUSES.map((s) => ({
        value: s.value,
        label: statusLabel(s.value, t),
      })),
    [t],
  );

  const severityOptions: MultiFilterOption[] = useMemo(
    () => [
      { value: SEVERITY_UNSET, label: t("backlog.severityUnset") },
      ...WORK_SEVERITY_VALUES.map((value) => ({
        value,
        label: t(`severity.${value}_label`),
      })),
    ],
    [t],
  );

  const assigneeOptions: MultiFilterOption[] = useMemo(
    () => [
      { value: ASSIGNEE_UNASSIGNED, label: t("backlog.unassigned") },
      ...assignees.map((person) => ({
        value: person.id,
        label: person.name,
        searchKey: `${person.name} ${person.username}`,
      })),
    ],
    [assignees, t],
  );

  const scopeOptions: MultiFilterOption[] = useMemo(
    () => [
      { value: SCOPE_NONE_KEY, label: t("backlog.noScope") },
      ...localizedIssueScopes(t).map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    ],
    [t],
  );

  const epicOptions: MultiFilterOption[] = useMemo(
    () => [
      { value: EPIC_NONE_KEY, label: t("backlog.noEpic") },
      ...mergedEpics.map((ep) => ({
        value: ep.id,
        label: ep.title,
      })),
    ],
    [mergedEpics, t],
  );

  const releaseOptions: MultiFilterOption[] = useMemo(
    () => [
      { value: RELEASE_NONE_KEY, label: t("backlog.noRelease") },
      ...releases.map((rel) => ({
        value: rel.id,
        label: rel.name,
      })),
    ],
    [releases, t],
  );

  const groupLabels = useMemo(() => {
    const planningLabels: Partial<Record<BacklogPlanningState, string>> = {
      unplanned: t("backlog.planning.unplanned"),
      ready: t("backlog.planning.ready"),
      in_sprint: t("backlog.planning.in_sprint"),
      done: t("backlog.planning.done"),
    };
    const statusLabelsMap: Partial<Record<AppIssueStatus, string>> = {};
    for (const s of ISSUE_STATUSES) {
      statusLabelsMap[s.value] = statusLabel(s.value, t);
    }
    const severityLabelsMap: Partial<Record<WorkSeverity, string>> = {};
    for (const value of WORK_SEVERITY_VALUES) {
      severityLabelsMap[value] = t(`severity.${value}_label`);
    }
    return {
      noEpic: t("backlog.noEpic"),
      severityUnset: t("backlog.severityUnset"),
      planning: planningLabels,
      status: statusLabelsMap,
      severity: severityLabelsMap,
    };
  }, [t]);

  const boardGroupBy: BacklogBoardGroupBy =
    groupBy === "planning" || groupBy === "severity" || groupBy === "status"
      ? groupBy
      : "status";

  const groupedItems = useMemo(
    () =>
      groupBacklogItems(items, groupBy, {
        epics: mergedEpics,
        includeEmptyBuckets: false,
        labels: groupLabels,
      }),
    [items, groupBy, mergedEpics, groupLabels],
  );

  const boardColumns = useMemo(
    () =>
      groupBacklogItems(items, boardGroupBy, {
        epics: mergedEpics,
        includeEmptyBuckets: true,
        labels: groupLabels,
      }),
    [items, boardGroupBy, mergedEpics, groupLabels],
  );

  const lanes = useMemo(
    () =>
      buildBacklogLanes(items, laneBy, {
        sprints,
        releases,
        labels: {
          unplanned: t("backlog.planning.unplanned"),
          noRelease: t("backlog.noRelease"),
        },
      }),
    [items, laneBy, sprints, releases, t],
  );

  function toggleGroup(key: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const allGroupsCollapsed =
    groupedItems.length > 0 &&
    groupedItems.every((g) => collapsedGroups.has(g.key));

  const filters: Array<{ key: KindFilter; label: string }> = [
    { key: "all", label: t("backlog.filterAll") },
    { key: "PBI", label: t("backlog.filterPbi") },
    { key: "BUG", label: t("backlog.filterBug") },
  ];

  const effectivePlanningTab: BacklogPlanningFilter | "" =
    (planningFilter as BacklogPlanningFilter | "") ||
    (view === "lanes" ? "all" : "");

  const planningTabs: Array<{
    key: BacklogPlanningFilter;
    label: string;
  }> = [
    { key: "unplanned", label: t("backlog.planningUnplanned") },
    { key: "in_sprint", label: t("backlog.planningInSprint") },
    { key: "done", label: t("backlog.planningDone") },
    { key: "all", label: t("backlog.planningAll") },
  ];

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    pushFilters({ q: searchText.trim() || undefined });
  }

  function clearAllFilters() {
    setSearchText("");
    pushFilters({
      kind: undefined,
      planning: undefined,
      status: undefined,
      severity: undefined,
      assignee: undefined,
      scope: undefined,
      epic: undefined,
      release: undefined,
      q: undefined,
    });
  }

  function resetPbiForm() {
    setPbiError(null);
    setPbiTitle("");
    setPbiDescription("");
    setPbiUserStory("");
    setPbiFunctionalRequirements("");
    setPbiAcceptanceCriteria("");
    setPbiNonFunctionalRequirements("");
    setPbiOutOfScope("");
    setPbiPoints("");
    setPbiEffortMinutes("");
    setPbiSeverity("");
    setPbiScope("");
    setPbiMediaUrls([""]);
    setPbiEpicId("");
    setInlineEpicOpen(false);
    setInlineEpicTitle("");
  }

  async function move(item: BacklogListItem, direction: "up" | "down") {
    const index = items.findIndex((row) => row.id === item.id);
    const neighbor = direction === "up" ? items[index - 1] : items[index + 1];
    if (!neighbor) return;
    setPending(true);
    try {
      const res = await fetch(`/api/backlog-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          direction === "up"
            ? { beforeId: neighbor.id }
            : { afterId: neighbor.id },
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.updateFailed"),
            t,
          ),
        );
        return;
      }
      toast.success(t("toasts.backlogReordered"));
      router.refresh();
    } catch {
      toast.error(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  async function createEpicRequest(rawTitle: string): Promise<BacklogEpicRef | null> {
    const title = rawTitle.trim();
    if (title.length < 2) return null;
    setPending(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/epics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.updateFailed"),
            t,
          ),
        );
        return null;
      }
      const created = data.epic as BacklogEpicRef | undefined;
      if (created?.id) {
        setEpicList((prev) =>
          prev.some((e) => e.id === created.id) ? prev : [...prev, created],
        );
      }
      toast.success(t("toasts.epicCreated"));
      router.refresh();
      return created ?? null;
    } catch {
      toast.error(t("errors.updateFailed"));
      return null;
    } finally {
      setPending(false);
    }
  }

  async function onCreateEpic(e: FormEvent) {
    e.preventDefault();
    const created = await createEpicRequest(epicTitle);
    if (created) setEpicTitle("");
  }

  async function onCreateInlineEpic() {
    const created = await createEpicRequest(inlineEpicTitle);
    if (created?.id) {
      setPbiEpicId(created.id);
      setInlineEpicTitle("");
      setInlineEpicOpen(false);
    }
  }

  async function onUpdateEpic(
    epicId: string,
    patch: { title?: string; status?: "OPEN" | "CLOSED" },
  ) {
    setPending(true);
    try {
      const res = await fetch(`/api/epics/${epicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.updateFailed"),
            t,
          ),
        );
        return;
      }
      setEditingEpicId(null);
      setEpicList((prev) =>
        prev.map((ep) =>
          ep.id === epicId
            ? {
                ...ep,
                ...(patch.title ? { title: patch.title } : {}),
                ...(patch.status ? { status: patch.status } : {}),
              }
            : ep,
        ),
      );
      toast.success(t("toasts.epicUpdated"));
      router.refresh();
    } catch {
      toast.error(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  async function onCreatePbi(e: FormEvent) {
    e.preventDefault();
    if (pbiTitle.trim().length < 3) return;
    setPending(true);
    setPbiError(null);
    const minutes = pbiEffortMinutes.trim();
    try {
      const res = await fetch(`/api/projects/${project.id}/backlog`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "PBI",
          title: pbiTitle.trim(),
          description: pbiDescription.trim() || undefined,
          userStory: pbiUserStory.trim() || undefined,
          functionalRequirements: pbiFunctionalRequirements.trim() || undefined,
          acceptanceCriteria: pbiAcceptanceCriteria.trim() || undefined,
          nonFunctionalRequirements:
            pbiNonFunctionalRequirements.trim() || undefined,
          outOfScope: pbiOutOfScope.trim() || undefined,
          storyPoints: pbiPoints ? Number(pbiPoints) : undefined,
          effortEstimateHours: minutes
            ? Number.parseInt(minutes, 10) / 60
            : undefined,
          severity: pbiSeverity || undefined,
          scope: pbiScope || undefined,
          mediaUrls: cleanMediaUrls(pbiMediaUrls),
          epicId: pbiEpicId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPbiError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.updateFailed"),
            t,
          ),
        );
        return;
      }
      resetPbiForm();
      setShowNewPbi(false);
      toast.success(t("toasts.backlogUpdated"));
      router.refresh();
    } catch {
      setPbiError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={project.key}
        title={t("backlog.title")}
        description={t("backlog.subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ProjectSwitcher
              projects={projects}
              currentProjectId={project.id}
              section="backlog"
            />
            {canEpics ? (
              <Button
                type="button"
                size="sm"
                variant={showManageEpics ? "secondary" : "outline"}
                onClick={() => setShowManageEpics((v) => !v)}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                {t("backlog.manageEpics")}
                {mergedEpics.length > 0 ? ` (${mergedEpics.length})` : ""}
              </Button>
            ) : null}
            {canCreateBug ? (
              <HoverPrefetchLink
                href={`/issues/new?project=${project.id}`}
                className={cn(
                  buttonVariants({
                    size: "sm",
                    variant: canCreatePbi ? "secondary" : "default",
                  }),
                )}
              >
                <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                {t("issues.newIssue")}
              </HoverPrefetchLink>
            ) : null}
            {canCreatePbi ? (
              <HoverPrefetchLink
                href={`/projects/${project.id}/backlog/new`}
                className={buttonVariants({ size: "sm" })}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t("backlog.newPbi")}
              </HoverPrefetchLink>
            ) : null}
          </div>
        }
      />

      <ProjectSubNav projectId={project.id} active="backlog" />

      {/* Compact view tabs + inline summary strip */}
      <div className="flex flex-col gap-1 border-b border-[var(--border)] sm:flex-row sm:items-end sm:justify-between">
        <BacklogViewSwitcher
          activeView={view}
          buildHref={(nextView) =>
            buildHref({
              view: nextView === "table" ? undefined : nextView,
              ...(nextView === "board" &&
              groupBy !== "status" &&
              groupBy !== "planning" &&
              groupBy !== "severity"
                ? { groupBy: "status" }
                : {}),
            })
          }
        />

        <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 text-[12px] tabular-nums">
          <div className="flex items-baseline gap-1.5">
            <dt className="text-[var(--muted)]">{t("backlog.summaryTotal")}</dt>
            <dd className="font-semibold text-[var(--ink)]">{total}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-[var(--muted)]">
              {t("backlog.summaryNeedsAction")}
            </dt>
            <dd className="font-semibold text-[var(--primary)]">
              {summary.needsActionCount}
            </dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-[var(--muted)]">{t("backlog.summaryDone")}</dt>
            <dd className="font-semibold text-[var(--mark-resolved)]">
              {summary.doneCount}
            </dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-[var(--muted)]">
              {t("backlog.summaryPoints")}
            </dt>
            <dd className="font-semibold text-[var(--ink)]">
              {summary.pointsSum}
            </dd>
          </div>
        </dl>
      </div>

      {/* Collapsible Epics management panel */}
      {canEpics && showManageEpics ? (
        <section
          aria-label={t("backlog.manageEpics")}
          className="space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              {t("backlog.manageEpics")}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label={t("common.close")}
              onClick={() => setShowManageEpics(false)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          <form
            onSubmit={onCreateEpic}
            className="flex flex-wrap items-center gap-2"
          >
            <Input
              value={epicTitle}
              onChange={(e) => setEpicTitle(e.target.value)}
              placeholder={t("backlog.epicTitlePlaceholder")}
              maxLength={160}
              className="max-w-sm bg-[var(--panel)]"
              aria-label={t("backlog.epicTitlePlaceholder")}
            />
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              disabled={pending || epicTitle.trim().length < 2}
            >
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
              {t("backlog.addEpic")}
            </Button>
          </form>
          {mergedEpics.length > 0 ? (
            <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)]">
              {mergedEpics.map((ep) => (
                <li
                  key={ep.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[13px]"
                >
                  {editingEpicId === ep.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <Input
                        value={editingEpicTitle}
                        onChange={(e) => setEditingEpicTitle(e.target.value)}
                        className="h-8 text-[13px]"
                        maxLength={160}
                        aria-label={t("backlog.epicTitlePlaceholder")}
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending || editingEpicTitle.trim().length < 2}
                        onClick={() =>
                          onUpdateEpic(ep.id, {
                            title: editingEpicTitle.trim(),
                          })
                        }
                      >
                        {t("common.save")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingEpicId(null)}
                      >
                        {t("common.cancel")}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <span
                        className={cn(
                          "font-medium",
                          ep.status === "CLOSED"
                            ? "text-[var(--muted)] line-through"
                            : "text-[var(--ink)]",
                        )}
                      >
                        {ep.title}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() => {
                            setEditingEpicId(ep.id);
                            setEditingEpicTitle(ep.title);
                          }}
                        >
                          {t("backlog.renameEpic")}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            onUpdateEpic(ep.id, {
                              status: ep.status === "CLOSED" ? "OPEN" : "CLOSED",
                            })
                          }
                        >
                          {ep.status === "CLOSED"
                            ? t("backlog.reopenEpic")
                            : t("backlog.closeEpic")}
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {/* Streamlined two-row toolbar: planning/kind/search + compact filter chips */}
      <div className="space-y-2 border-b border-[var(--border)] pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-0.5"
              role="tablist"
              aria-label={t("backlog.colPlanning")}
            >
              {planningTabs.map((tab) => {
                const active =
                  effectivePlanningTab === tab.key ||
                  (!effectivePlanningTab && tab.key === "unplanned");
                return (
                  <HoverPrefetchLink
                    key={tab.key}
                    role="tab"
                    aria-selected={active}
                    href={buildHref({ planning: tab.key })}
                    className={cn(
                      "rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors",
                      active
                        ? "bg-[var(--panel)] text-[var(--ink)] shadow-xs"
                        : "text-[var(--muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {tab.label}
                  </HoverPrefetchLink>
                );
              })}
            </div>

            <div
              className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-0.5"
              role="tablist"
              aria-label={t("backlog.colKind")}
            >
              {filters.map((item) => {
                const active = kindFilter === item.key;
                return (
                  <HoverPrefetchLink
                    key={item.key}
                    role="tab"
                    aria-selected={active}
                    href={buildHref({
                      kind: item.key === "all" ? undefined : item.key,
                    })}
                    className={cn(
                      "rounded-[calc(var(--radius-control)-2px)] px-2 py-1 text-[12px] font-medium transition-colors",
                      active
                        ? "bg-[var(--panel)] text-[var(--ink)] shadow-xs"
                        : "text-[var(--muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {item.label}
                  </HoverPrefetchLink>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={onSearchSubmit}
            className="relative w-full sm:w-[220px]"
          >
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t("backlog.searchPlaceholder")}
              aria-label={t("backlog.searchPlaceholder")}
              className="h-8 bg-[var(--panel)] pl-8 pr-7 text-[12px]"
            />
            {searchText.trim() ? (
              <button
                type="button"
                className="absolute top-1/2 right-1.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-[var(--radius-chip)] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]/25"
                aria-label={t("issues.clearSearch")}
                onClick={() => {
                  setSearchText("");
                  if (query) pushFilters({ q: undefined });
                }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <IssuesMultiFilterField
              fieldId="backlog-filter-status"
              fieldLabel={t("backlog.statusFilter")}
              paramKey="status"
              value={statusFilter || undefined}
              options={statusOptions}
              pushFilters={pushFilters}
              compact
              open={openFilter === "status"}
              onOpenChange={(open) => setOpenFilter(open ? "status" : null)}
            />
            <IssuesMultiFilterField
              fieldId="backlog-filter-severity"
              fieldLabel={t("backlog.filterSeverity")}
              paramKey="severity"
              value={severityFilter || undefined}
              options={severityOptions}
              pushFilters={pushFilters}
              compact
              open={openFilter === "severity"}
              onOpenChange={(open) => setOpenFilter(open ? "severity" : null)}
            />
            <IssuesMultiFilterField
              fieldId="backlog-filter-assignee"
              fieldLabel={t("backlog.filterAssignee")}
              paramKey="assignee"
              value={assigneeFilter || undefined}
              options={assigneeOptions}
              pushFilters={pushFilters}
              searchable
              compact
              open={openFilter === "assignee"}
              onOpenChange={(open) => setOpenFilter(open ? "assignee" : null)}
            />
            <IssuesMultiFilterField
              fieldId="backlog-filter-scope"
              fieldLabel={t("backlog.filterScope")}
              paramKey="scope"
              value={scopeFilter || undefined}
              options={scopeOptions}
              pushFilters={pushFilters}
              compact
              open={openFilter === "scope"}
              onOpenChange={(open) => setOpenFilter(open ? "scope" : null)}
            />
            <IssuesMultiFilterField
              fieldId="backlog-filter-epic"
              fieldLabel={t("backlog.epic")}
              paramKey="epic"
              value={epicFilter || undefined}
              options={epicOptions}
              pushFilters={pushFilters}
              searchable={epicOptions.length > 8}
              compact
              open={openFilter === "epic"}
              onOpenChange={(open) => setOpenFilter(open ? "epic" : null)}
            />
            {releases.length > 0 || releaseFilter ? (
              <IssuesMultiFilterField
                fieldId="backlog-filter-release"
                fieldLabel={t("backlog.filterRelease")}
                paramKey="release"
                value={releaseFilter || undefined}
                options={releaseOptions}
                pushFilters={pushFilters}
                compact
                open={openFilter === "release"}
                onOpenChange={(open) => setOpenFilter(open ? "release" : null)}
              />
            ) : null}
            {activeFilterCount > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[12px] text-[var(--muted)] hover:text-[var(--ink)]"
                onClick={clearAllFilters}
              >
                <X className="h-3 w-3" aria-hidden="true" />
                {t("backlog.clearAllFilters")} ({activeFilterCount})
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {view === "table" || view === "cards" ? (
              <Select
                value={groupBy}
                onValueChange={(v) =>
                  pushFilters({
                    groupBy: v === "none" ? undefined : v,
                  })
                }
              >
                <SelectTrigger
                  aria-label={t("backlog.groupBy")}
                  className="h-7 w-auto min-w-[125px] gap-1.5 border-[var(--border)] bg-[var(--panel)] px-2.5 text-[12px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BACKLOG_GROUP_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "none"
                        ? t("backlog.groupNone")
                        : value === "epic"
                          ? t("backlog.groupEpic")
                          : value === "planning"
                            ? t("backlog.groupPlanning")
                            : value === "status"
                              ? t("backlog.groupStatus")
                              : t("backlog.groupSeverity")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}

            <Select
              value={sort}
              onValueChange={(v) =>
                pushFilters({
                  sort: v === "rank" ? undefined : v,
                })
              }
            >
              <SelectTrigger
                aria-label={t("backlog.sortBy")}
                className="h-7 w-auto min-w-[130px] gap-1.5 border-[var(--border)] bg-[var(--panel)] px-2.5 text-[12px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BACKLOG_SORT_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value === "rank"
                      ? t("backlog.sortRank")
                      : value === "updated"
                        ? t("backlog.sortUpdated")
                        : value === "created"
                          ? t("backlog.sortCreated")
                          : value === "severity"
                            ? t("backlog.sortSeverity")
                            : value === "points"
                              ? t("backlog.sortPoints")
                              : t("backlog.sortCode")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(view === "table" || view === "cards") &&
            groupBy !== "none" &&
            groupedItems.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[12px]"
                onClick={() =>
                  setCollapsedGroups(
                    allGroupsCollapsed
                      ? new Set()
                      : new Set(groupedItems.map((g) => g.key)),
                  )
                }
              >
                {allGroupsCollapsed
                  ? t("backlog.expandAll")
                  : t("backlog.collapseAll")}
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Active view */}
      {items.length === 0 && view !== "lanes" ? (
        <EmptyState
          title={total === 0 && activeFilterCount === 0 ? t("backlog.emptyFirst") : t("backlog.empty")}
        />
      ) : view === "board" ? (
        <BacklogBoardView
          columns={boardColumns}
          boardGroupBy={boardGroupBy}
          onChangeBoardGroupBy={(next) => pushFilters({ groupBy: next })}
        />
      ) : view === "cards" ? (
        <BacklogCardsView
          items={items}
          groups={groupedItems}
          groupBy={groupBy}
          collapsedGroups={collapsedGroups}
          onToggleGroup={toggleGroup}
        />
      ) : view === "lanes" ? (
        <BacklogLanesView
          lanes={lanes}
          laneBy={laneBy}
          onChangeLaneBy={(next) =>
            pushFilters({
              laneBy: next === "sprint" ? undefined : next,
            })
          }
        />
      ) : (
        <BacklogTableView
          items={items}
          groups={groupedItems}
          groupBy={groupBy}
          collapsedGroups={collapsedGroups}
          onToggleGroup={toggleGroup}
          canReorder={canReorderHere}
          pending={pending}
          onMove={move}
        />
      )}

      {/* Redesigned Create PBI Dialog */}
      {canCreatePbi ? (
        <Dialog
          open={showNewPbi}
          onOpenChange={(open) => {
            setShowNewPbi(open);
            if (!open) setPbiError(null);
          }}
        >
          <DialogContent className="flex max-h-[88dvh] w-[min(46rem,calc(100vw-2rem))] flex-col overflow-hidden p-0">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <DialogTitle>{t("backlog.createPbiTitle")}</DialogTitle>
              <DialogDescription>
                {t("backlog.createPbiSubtitle")}
              </DialogDescription>
            </div>

            <form
              onSubmit={onCreatePbi}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                {/* Section 1: Overview */}
                <fieldset className="space-y-3">
                  <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("backlog.pbiSectionOverview")}
                  </legend>
                  <div className="space-y-1.5">
                    <Label htmlFor="pbi-title" required>
                      {t("backlog.fieldTitle")}
                    </Label>
                    <Input
                      id="pbi-title"
                      value={pbiTitle}
                      onChange={(e) => setPbiTitle(e.target.value)}
                      required
                      minLength={3}
                      maxLength={160}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pbi-description">
                      {t("backlog.fieldDescription")}
                    </Label>
                    <Textarea
                      id="pbi-description"
                      value={pbiDescription}
                      onChange={(e) => setPbiDescription(e.target.value)}
                      rows={2}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pbi-story">{t("tickets.userStory")}</Label>
                    <Textarea
                      id="pbi-story"
                      value={pbiUserStory}
                      onChange={(e) => setPbiUserStory(e.target.value)}
                      rows={2}
                    />
                  </div>
                </fieldset>

                {/* Section 2: Specification */}
                <fieldset className="space-y-3 border-t border-[var(--border)] pt-4">
                  <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("backlog.pbiSectionSpec")}
                  </legend>
                  <div className="space-y-1.5">
                    <Label htmlFor="pbi-fr">
                      {t("tickets.functionalRequirements")}
                    </Label>
                    <Textarea
                      id="pbi-fr"
                      value={pbiFunctionalRequirements}
                      onChange={(e) =>
                        setPbiFunctionalRequirements(e.target.value)
                      }
                      rows={3}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pbi-ac">
                      {t("backlog.acceptanceCriteria")}
                    </Label>
                    <Textarea
                      id="pbi-ac"
                      value={pbiAcceptanceCriteria}
                      onChange={(e) => setPbiAcceptanceCriteria(e.target.value)}
                      placeholder={t("backlog.acceptanceCriteriaPlaceholder")}
                      rows={3}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="pbi-nfr">
                        {t("backlog.nonFunctionalRequirements")}
                      </Label>
                      <Textarea
                        id="pbi-nfr"
                        value={pbiNonFunctionalRequirements}
                        onChange={(e) =>
                          setPbiNonFunctionalRequirements(e.target.value)
                        }
                        placeholder={t(
                          "backlog.nonFunctionalRequirementsPlaceholder",
                        )}
                        rows={2}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pbi-oos">
                        {t("backlog.outOfScope")}
                      </Label>
                      <Textarea
                        id="pbi-oos"
                        value={pbiOutOfScope}
                        onChange={(e) => setPbiOutOfScope(e.target.value)}
                        placeholder={t("backlog.outOfScopePlaceholder")}
                        rows={2}
                      />
                    </div>
                  </div>
                  <MediaUrlsField
                    urls={pbiMediaUrls}
                    onChange={setPbiMediaUrls}
                    label={t("backlog.designLinks")}
                    showPolicyHints={false}
                  />
                </fieldset>

                {/* Section 3: Estimation & Scope */}
                <fieldset className="space-y-3 border-t border-[var(--border)] pt-4">
                  <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("backlog.pbiSectionEstimate")}
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="pbi-scope">{t("issues.colScope")}</Label>
                      <Select
                        value={pbiScope || NONE}
                        onValueChange={(v) =>
                          setPbiScope(
                            v === NONE ? "" : (v as AppIssueScope),
                          )
                        }
                      >
                        <SelectTrigger id="pbi-scope">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            {t("backlog.noScope")}
                          </SelectItem>
                          {localizedIssueScopes(t).map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pbi-severity">
                        {t("tickets.severity")}
                      </Label>
                      <Select
                        value={pbiSeverity || NONE}
                        onValueChange={(v) =>
                          setPbiSeverity(v === NONE ? "" : v)
                        }
                      >
                        <SelectTrigger id="pbi-severity">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            {t("issues.severityUnset")}
                          </SelectItem>
                          {WORK_SEVERITY_VALUES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {t(`severity.${value}_label`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pbi-points">
                        {t("tickets.storyPoints")}
                      </Label>
                      <Input
                        id="pbi-points"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={55}
                        step={1}
                        list="pbiStoryPointSuggestions"
                        value={pbiPoints}
                        onChange={(e) => setPbiPoints(e.target.value)}
                        placeholder="1–55"
                      />
                      <datalist id="pbiStoryPointSuggestions">
                        {STORY_POINT_VALUES.map((pts) => (
                          <option key={pts} value={pts} />
                        ))}
                      </datalist>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pbi-effort">
                        {t("tickets.effortEstimate")}
                      </Label>
                      <Input
                        id="pbi-effort"
                        type="number"
                        min={1}
                        max={10080}
                        step={1}
                        value={pbiEffortMinutes}
                        onChange={(e) => setPbiEffortMinutes(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Epic picker with inline + New epic */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="pbi-epic">{t("backlog.epic")}</Label>
                      {canEpics ? (
                        <button
                          type="button"
                          onClick={() => setInlineEpicOpen((v) => !v)}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--primary)] hover:underline"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          {t("backlog.newEpicInline")}
                        </button>
                      ) : null}
                    </div>
                    {inlineEpicOpen && canEpics ? (
                      <div className="flex items-center gap-2">
                        <Input
                          value={inlineEpicTitle}
                          onChange={(e) => setInlineEpicTitle(e.target.value)}
                          placeholder={t("backlog.epicTitlePlaceholder")}
                          maxLength={160}
                          aria-label={t("backlog.epicTitlePlaceholder")}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={pending || inlineEpicTitle.trim().length < 2}
                          onClick={onCreateInlineEpic}
                        >
                          {t("backlog.addEpic")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setInlineEpicOpen(false);
                            setInlineEpicTitle("");
                          }}
                        >
                          {t("common.cancel")}
                        </Button>
                      </div>
                    ) : null}
                    <Select
                      value={pbiEpicId || NONE}
                      onValueChange={(v) =>
                        setPbiEpicId(v === NONE ? "" : v)
                      }
                    >
                      <SelectTrigger id="pbi-epic">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>
                          {t("backlog.noEpic")}
                        </SelectItem>
                        {openEpics.map((ep) => (
                          <SelectItem key={ep.id} value={ep.id}>
                            {ep.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </fieldset>

                {pbiError ? (
                  <p role="alert" className="text-[13px] text-[var(--danger)]">
                    {pbiError}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    setShowNewPbi(false);
                    setPbiError(null);
                  }}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" size="sm" disabled={pending}>
                  {pending ? t("common.creating") : t("backlog.newPbi")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
