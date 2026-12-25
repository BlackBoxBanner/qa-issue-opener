"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Bug,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  Layers,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { PlanningBadge } from "@/components/planning-badge";
import { ProjectSubNav } from "@/components/project-sub-nav";
import {
  ProjectSwitcher,
  type ProjectSwitcherOption,
} from "@/components/project-switcher";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusBadge } from "@/components/status-badge";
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
import { useT } from "@/i18n/locale-provider";
import { localizedIssueScopes, mapApiError, statusLabel } from "@/i18n/labels";
import { backlogListPath } from "@/lib/backlog-list-where";
import {
  backlogPlanningState,
  LEGACY_DONE_ISSUE_STATUSES,
} from "@/lib/backlog-progress";
import { STORY_POINT_VALUES } from "@/lib/backlog-rank";
import { WORK_SEVERITY_VALUES } from "@/lib/severity";
import {
  canCreateBacklogItem,
  canManageEpics,
  canReorderBacklog,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { ISSUE_STATUSES, type AppIssueScope, type AppRole } from "@/lib/types";
import type {
  BacklogEpicRef,
  BacklogKind,
  BacklogListItem,
  BacklogProject,
} from "./backlog-types";

type KindFilter = "all" | BacklogKind;

const NONE = "__none__";

function hrefFor(
  projectId: string,
  kind: KindFilter,
  opts?: { epic?: string; status?: string; q?: string },
) {
  return backlogListPath(projectId, {
    kind: kind === "all" ? undefined : kind,
    epic: opts?.epic || undefined,
    status: opts?.status || undefined,
    q: opts?.q || undefined,
  });
}

function KindBadge({
  kind,
  label,
}: {
  kind: BacklogKind;
  label: string;
}) {
  const isPbi = kind === "PBI";
  const Icon = isPbi ? Bookmark : Bug;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--radius-chip)] px-1.5 py-0.5 text-[11px] font-medium",
        isPbi
          ? "bg-[var(--primary-soft)] text-[var(--primary)]"
          : "bg-[var(--danger-soft)] text-[var(--danger)]",
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

export function BacklogListClient({
  project,
  projects = [],
  items,
  epics,
  kindFilter,
  epicFilter = "",
  statusFilter = "",
  query = "",
  total,
  userRole,
}: {
  project: BacklogProject;
  projects?: ProjectSwitcherOption[];
  items: BacklogListItem[];
  epics: BacklogEpicRef[];
  kindFilter: KindFilter;
  epicFilter?: string;
  statusFilter?: string;
  query?: string;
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

  const activeStatusValue = ISSUE_STATUSES.map((s) => s.value)
    .filter(
      (s) => !(LEGACY_DONE_ISSUE_STATUSES as readonly string[]).includes(s),
    )
    .join(",");
  const doneStatusValue = LEGACY_DONE_ISSUE_STATUSES.join(",");

  const filters: Array<{ key: KindFilter; label: string }> = [
    { key: "all", label: t("backlog.filterAll") },
    { key: "PBI", label: t("backlog.filterPbi") },
    { key: "BUG", label: t("backlog.filterBug") },
  ];

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    router.push(
      hrefFor(project.id, kindFilter, {
        epic: epicFilter,
        status: statusFilter,
        q: searchText.trim(),
      }),
    );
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

      {/* Compact summary strip */}
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("backlog.summaryTotal")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {total}
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("backlog.summaryNeedsAction")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--primary)]">
            {summary.needsActionCount}
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("backlog.summaryDone")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--mark-resolved)]">
            {summary.doneCount}
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("backlog.summaryPoints")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {summary.pointsSum}
          </dd>
        </div>
      </dl>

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

      {/* Unified filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
        <div
          className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-0.5"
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
                href={hrefFor(project.id, item.key, {
                  epic: epicFilter,
                  status: statusFilter,
                  q: query,
                })}
                className={cn(
                  "rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-[12px] font-medium transition-colors",
                  active
                    ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]",
                )}
              >
                {item.label}
              </HoverPrefetchLink>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter || "__all__"}
            onValueChange={(v) => {
              router.push(
                hrefFor(project.id, kindFilter, {
                  epic: epicFilter,
                  status: v === "__all__" ? "" : v,
                  q: query,
                }),
              );
            }}
          >
            <SelectTrigger
              aria-label={t("backlog.statusFilter")}
              className="h-8 w-[180px] bg-[var(--panel)] text-[13px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">
                {t("backlog.statusFilterAll")}
              </SelectItem>
              <SelectItem value={activeStatusValue}>
                {t("backlog.statusFilterNeedsAction")}
              </SelectItem>
              <SelectItem value={doneStatusValue}>
                {t("backlog.statusFilterDone")}
              </SelectItem>
              {ISSUE_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {statusLabel(s.value, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {statusFilter ? (
            <HoverPrefetchLink
              href={hrefFor(project.id, kindFilter, {
                epic: epicFilter,
                q: query,
              })}
              className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)]"
              aria-label={t("backlog.clearStatusFilter")}
              title={t("backlog.clearStatusFilter")}
            >
              <X className="h-3 w-3" aria-hidden="true" />
              {t("backlog.clearStatusFilter")}
            </HoverPrefetchLink>
          ) : null}
          {mergedEpics.length > 0 ? (
            <Select
              value={epicFilter || "__all__"}
              onValueChange={(v) => {
                router.push(
                  hrefFor(project.id, kindFilter, {
                    epic: v === "__all__" ? "" : v,
                    status: statusFilter,
                    q: query,
                  }),
                );
              }}
            >
              <SelectTrigger
                aria-label={t("backlog.epic")}
                className="h-8 w-[170px] bg-[var(--panel)] text-[13px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{t("backlog.filterAll")}</SelectItem>
                {mergedEpics.map((ep) => (
                  <SelectItem key={ep.id} value={ep.id}>
                    {ep.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <form onSubmit={onSearchSubmit} className="flex items-center gap-1.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]"
                aria-hidden="true"
              />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t("backlog.searchPlaceholder")}
                aria-label={t("backlog.searchPlaceholder")}
                className="h-8 w-[190px] bg-[var(--panel)] pl-8 text-[13px]"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm">
              {t("common.search")}
            </Button>
          </form>
        </div>
      </div>

      {/* Redesigned Backlog table */}
      {items.length === 0 ? (
        <EmptyState
          title={total === 0 ? t("backlog.emptyFirst") : t("backlog.empty")}
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
          <table className="min-w-full text-left text-[13px]">
            <caption className="sr-only">{t("backlog.title")}</caption>
            <thead className="bg-[var(--surface)]">
              <tr className="border-b border-[var(--border)] text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {canReorder ? (
                  <th scope="col" className="w-16 px-4 py-2.5">
                    {t("backlog.colRank")}
                  </th>
                ) : null}
                <th
                  scope="col"
                  className={cn(
                    "py-2.5 pr-3 whitespace-nowrap",
                    canReorder ? "pl-2" : "pl-4",
                  )}
                >
                  {t("backlog.colCode")}
                </th>
                <th scope="col" className="px-3 py-2.5">
                  {t("backlog.colTitle")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 sm:table-cell"
                >
                  {t("backlog.colKind")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 md:table-cell"
                >
                  {t("backlog.colEpic")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 text-center lg:table-cell"
                >
                  {t("backlog.colPoints")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 md:table-cell"
                >
                  {t("backlog.colSeverity")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 sm:table-cell"
                >
                  {t("backlog.colStatus")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  {t("backlog.colPlanning")}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const planningState = backlogPlanningState({
                  sprintId: item.sprintId,
                  sprintCompletedId: item.sprintCompletedId,
                  taskStatuses: item.taskStatuses ?? [],
                  status: item.status,
                });
                const isDone = planningState === "done";
                return (
                <tr
                  key={item.id}
                  className={cn(
                    "border-b border-[var(--border)] transition-colors last:border-b-0 hover:bg-[var(--hover)]",
                    isDone && "bg-[var(--surface)]/45",
                  )}
                >
                  {canReorder ? (
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={
                            pending ||
                            index === 0 ||
                            item.sprintId !== null ||
                            items[index - 1]?.sprintId !== null
                          }
                          aria-label={t("backlog.moveUp")}
                          onClick={() => move(item, "up")}
                        >
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={
                            pending ||
                            index === items.length - 1 ||
                            item.sprintId !== null ||
                            items[index + 1]?.sprintId !== null
                          }
                          aria-label={t("backlog.moveDown")}
                          onClick={() => move(item, "down")}
                        >
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  ) : null}
                  <td
                    className={cn(
                      "py-2.5 pr-3 font-mono text-[12px] whitespace-nowrap text-[var(--muted)]",
                      canReorder ? "pl-2" : "pl-4",
                    )}
                  >
                    <HoverPrefetchLink
                      href={`/backlog/${item.id}`}
                      className="hover:text-[var(--primary)] hover:underline"
                    >
                      {item.code}
                    </HoverPrefetchLink>
                  </td>
                  <td className="px-3 py-2.5">
                    <HoverPrefetchLink
                      href={`/backlog/${item.id}`}
                      className={cn(
                        "font-medium hover:text-[var(--primary)] hover:underline",
                        isDone
                          ? "text-[var(--muted)]"
                          : "text-[var(--ink)]",
                      )}
                    >
                      {item.title}
                    </HoverPrefetchLink>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:hidden">
                      <KindBadge
                        kind={item.kind}
                        label={
                          item.kind === "PBI"
                            ? t("backlog.filterPbi")
                            : t("backlog.filterBug")
                        }
                      />
                      <StatusBadge status={item.status} kind="issue" />
                      {item.epic ? (
                        <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] text-[var(--muted)]">
                          {item.epic.title}
                        </span>
                      ) : null}
                      {item.severity ? (
                        <SeverityBadge severity={item.severity} />
                      ) : null}
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 whitespace-nowrap sm:table-cell">
                    <KindBadge
                      kind={item.kind}
                      label={
                        item.kind === "PBI"
                          ? t("backlog.filterPbi")
                          : t("backlog.filterBug")
                      }
                    />
                  </td>
                  <td className="hidden px-3 py-2.5 text-[var(--muted)] md:table-cell">
                    {item.epic ? (
                      <span className="inline-flex max-w-[12rem] truncate rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--ink)]">
                        {item.epic.title}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="hidden px-3 py-2.5 text-center lg:table-cell">
                    {item.kind === "PBI" && item.storyPoints != null ? (
                      <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink)]">
                        {item.storyPoints}
                      </span>
                    ) : (
                      <span className="text-[12px] text-[var(--muted)]">—</span>
                    )}
                  </td>
                  <td className="hidden px-3 py-2.5 md:table-cell">
                    {item.severity ? (
                      <SeverityBadge severity={item.severity} />
                    ) : (
                      <span className="text-[12px] text-[var(--muted)]">
                        {item.kind === "BUG" ? t("issues.severityUnset") : "—"}
                      </span>
                    )}
                  </td>
                  <td className="hidden px-3 py-2.5 whitespace-nowrap sm:table-cell">
                    <StatusBadge status={item.status} kind="issue" />
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <PlanningBadge
                      state={planningState}
                      sprintName={item.sprint?.name}
                    />
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
                      <Select
                        value={pbiPoints || NONE}
                        onValueChange={(v) =>
                          setPbiPoints(v === NONE ? "" : v)
                        }
                      >
                        <SelectTrigger id="pbi-points">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            {t("tickets.noStoryPoints")}
                          </SelectItem>
                          {STORY_POINT_VALUES.map((pts) => (
                            <SelectItem key={pts} value={String(pts)}>
                              {pts}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
