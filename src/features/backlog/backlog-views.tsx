"use client";

import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PlanningBadge } from "@/components/planning-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/locale-provider";
import { backlogPlanningState } from "@/lib/backlog-progress";
import {
  BACKLOG_BOARD_GROUP_VALUES,
  type BacklogBoardGroupBy,
  type BacklogGroup,
  type BacklogGroupBy,
  type BacklogLane,
  type BacklogLaneBy,
} from "@/lib/backlog-views";
import { cn } from "@/lib/utils";
import { BacklogItemCard, BacklogKindBadge } from "./backlog-item-card";
import type { BacklogListItem } from "./backlog-types";

export function BacklogGroupHeader({
  group,
  collapsed,
  onToggle,
}: {
  group: BacklogGroup<BacklogListItem>;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-left transition-colors hover:bg-[var(--hover)]"
    >
      <span className="flex min-w-0 items-center gap-2">
        {collapsed ? (
          <ChevronRight
            className="h-4 w-4 shrink-0 text-[var(--muted)]"
            aria-hidden="true"
          />
        ) : (
          <ChevronDown
            className="h-4 w-4 shrink-0 text-[var(--muted)]"
            aria-hidden="true"
          />
        )}
        <span
          className={cn(
            "truncate text-[13px] font-semibold",
            group.isFallback ? "text-[var(--muted)]" : "text-[var(--ink)]",
          )}
        >
          {group.label}
        </span>
        <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--muted)]">
          {group.items.length}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-3 text-[11px] tabular-nums text-[var(--muted)]">
        <span>
          {group.pbiCount} {t("backlog.filterPbi")} · {group.bugCount}{" "}
          {t("backlog.filterBug")}
        </span>
        {group.pointsSum > 0 ? (
          <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 font-mono font-semibold text-[var(--ink)]">
            {t("backlog.pointsShort", { points: group.pointsSum })}
          </span>
        ) : null}
      </span>
    </button>
  );
}

function BacklogTable({
  items,
  canReorder,
  pending,
  onMove,
}: {
  items: BacklogListItem[];
  canReorder: boolean;
  pending: boolean;
  onMove: (item: BacklogListItem, direction: "up" | "down") => void;
}) {
  const t = useT();
  return (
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
            <th scope="col" className="hidden px-3 py-2.5 sm:table-cell">
              {t("backlog.colKind")}
            </th>
            <th scope="col" className="hidden px-3 py-2.5 md:table-cell">
              {t("backlog.colEpic")}
            </th>
            <th
              scope="col"
              className="hidden px-3 py-2.5 text-center lg:table-cell"
            >
              {t("backlog.colPoints")}
            </th>
            <th scope="col" className="hidden px-3 py-2.5 md:table-cell">
              {t("backlog.colSeverity")}
            </th>
            <th scope="col" className="hidden px-3 py-2.5 xl:table-cell">
              {t("backlog.filterAssignee")}
            </th>
            <th scope="col" className="hidden px-3 py-2.5 sm:table-cell">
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
              totalTaskCount: item.taskCount,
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
                        onClick={() => onMove(item, "up")}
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
                        onClick={() => onMove(item, "down")}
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
                      isDone ? "text-[var(--muted)]" : "text-[var(--ink)]",
                    )}
                  >
                    {item.title}
                  </HoverPrefetchLink>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:hidden">
                    <BacklogKindBadge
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
                  <BacklogKindBadge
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
                <td className="hidden px-3 py-2.5 text-[12px] text-[var(--muted)] xl:table-cell">
                  {item.assignee ? item.assignee.name : "—"}
                </td>
                <td className="hidden px-3 py-2.5 whitespace-nowrap sm:table-cell">
                  <StatusBadge status={item.status} kind="issue" />
                </td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    {planningState === "ready" && (item.taskCount ?? 0) > 0 ? (
                      <span className="text-[11px] text-[var(--muted)] tabular-nums">
                        {t("backlog.plannedTasksCount", {
                          count: item.taskCount ?? 0,
                        })}
                      </span>
                    ) : null}
                    <PlanningBadge
                      state={planningState}
                      sprintName={item.sprint?.name}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function BacklogTableView({
  items,
  groups,
  groupBy,
  collapsedGroups,
  onToggleGroup,
  canReorder,
  pending,
  onMove,
}: {
  items: BacklogListItem[];
  groups: BacklogGroup<BacklogListItem>[];
  groupBy: BacklogGroupBy;
  collapsedGroups: Set<string>;
  onToggleGroup: (key: string) => void;
  canReorder: boolean;
  pending: boolean;
  onMove: (item: BacklogListItem, direction: "up" | "down") => void;
}) {
  if (groupBy === "none") {
    return (
      <BacklogTable
        items={items}
        canReorder={canReorder}
        pending={pending}
        onMove={onMove}
      />
    );
  }
  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const collapsed = collapsedGroups.has(group.key);
        return (
          <section key={group.key} className="space-y-2">
            <BacklogGroupHeader
              group={group}
              collapsed={collapsed}
              onToggle={() => onToggleGroup(group.key)}
            />
            {!collapsed ? (
              <BacklogTable
                items={group.items}
                canReorder={false}
                pending={pending}
                onMove={onMove}
              />
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

export function BacklogBoardView({
  columns,
  boardGroupBy,
  onChangeBoardGroupBy,
}: {
  columns: BacklogGroup<BacklogListItem>[];
  boardGroupBy: BacklogBoardGroupBy;
  onChangeBoardGroupBy: (next: BacklogBoardGroupBy) => void;
}) {
  const t = useT();
  const groupLabel = (key: BacklogBoardGroupBy) => {
    if (key === "planning") return t("backlog.groupPlanning");
    if (key === "severity") return t("backlog.groupSeverity");
    return t("backlog.groupStatus");
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-[12px] font-medium text-[var(--muted)]">
          {t("backlog.boardColumns")}
        </span>
        <Select
          value={boardGroupBy}
          onValueChange={(v) => onChangeBoardGroupBy(v as BacklogBoardGroupBy)}
        >
          <SelectTrigger
            aria-label={t("backlog.boardColumns")}
            className="h-8 w-[170px] bg-[var(--panel)] text-[13px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BACKLOG_BOARD_GROUP_VALUES.map((key) => (
              <SelectItem key={key} value={key}>
                {groupLabel(key)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2">
        {columns.map((column) => (
          <section
            key={column.key}
            className="flex min-w-[272px] w-[272px] shrink-0 flex-col rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]/70"
          >
            <header className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <h3
                  className={cn(
                    "truncate text-[12px] font-semibold uppercase tracking-wide",
                    column.isFallback ? "text-[var(--muted)]" : "text-[var(--ink)]",
                  )}
                >
                  {column.label}
                </h3>
                <span className="rounded-full bg-[var(--panel)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--muted)]">
                  {column.items.length}
                </span>
              </div>
              {column.pointsSum > 0 ? (
                <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--ink)]">
                  {t("backlog.pointsShort", { points: column.pointsSum })}
                </span>
              ) : null}
            </header>
            <div className="flex max-h-[68vh] flex-1 flex-col gap-2 overflow-y-auto p-2.5">
              {column.items.length === 0 ? (
                <p className="rounded-[var(--radius-control)] border border-dashed border-[var(--border)] px-3 py-6 text-center text-[12px] text-[var(--muted)]">
                  {t("backlog.columnEmpty")}
                </p>
              ) : (
                column.items.map((item) => (
                  <BacklogItemCard
                    key={item.id}
                    item={item}
                    compact
                    showPlanning={boardGroupBy !== "planning"}
                  />
                ))
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function BacklogCardsView({
  items,
  groups,
  groupBy,
  collapsedGroups,
  onToggleGroup,
}: {
  items: BacklogListItem[];
  groups: BacklogGroup<BacklogListItem>[];
  groupBy: BacklogGroupBy;
  collapsedGroups: Set<string>;
  onToggleGroup: (key: string) => void;
}) {
  if (groupBy === "none") {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <BacklogItemCard key={item.id} item={item} />
        ))}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const collapsed = collapsedGroups.has(group.key);
        return (
          <section key={group.key} className="space-y-2">
            <BacklogGroupHeader
              group={group}
              collapsed={collapsed}
              onToggle={() => onToggleGroup(group.key)}
            />
            {!collapsed ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {group.items.map((item) => (
                  <BacklogItemCard key={item.id} item={item} />
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

export function BacklogLanesView({
  lanes,
  laneBy,
  onChangeLaneBy,
}: {
  lanes: BacklogLane<BacklogListItem>[];
  laneBy: BacklogLaneBy;
  onChangeLaneBy: (next: BacklogLaneBy) => void;
}) {
  const t = useT();
  return (
    <div className="space-y-3">
      <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-0.5">
        <button
          type="button"
          onClick={() => onChangeLaneBy("sprint")}
          className={cn(
            "rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-[12px] font-medium transition-colors",
            laneBy === "sprint"
              ? "bg-[var(--primary-soft)] text-[var(--primary)]"
              : "text-[var(--muted)] hover:text-[var(--ink)]",
          )}
        >
          {t("backlog.laneBySprint")}
        </button>
        <button
          type="button"
          onClick={() => onChangeLaneBy("release")}
          className={cn(
            "rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-[12px] font-medium transition-colors",
            laneBy === "release"
              ? "bg-[var(--primary-soft)] text-[var(--primary)]"
              : "text-[var(--muted)] hover:text-[var(--ink)]",
          )}
        >
          {t("backlog.laneByRelease")}
        </button>
      </div>

      <div className="space-y-3">
        {lanes.map((lane) => (
          <section
            key={lane.key}
            className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]/55"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <h3
                  className={cn(
                    "truncate text-[13px] font-semibold",
                    lane.isFallback ? "text-[var(--muted)]" : "text-[var(--ink)]",
                  )}
                >
                  {lane.label}
                </h3>
                {lane.meta ? (
                  <span className="rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--panel)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--muted)]">
                    {lane.meta}
                  </span>
                ) : null}
                {lane.state && lane.state !== "NONE" && lane.state !== "UNPLANNED" ? (
                  <span className="rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--primary)]">
                    {lane.state}
                  </span>
                ) : null}
                <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--muted)]">
                  {lane.items.length}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] tabular-nums text-[var(--muted)]">
                <span>
                  {lane.pbiCount} {t("backlog.filterPbi")} · {lane.bugCount}{" "}
                  {t("backlog.filterBug")}
                </span>
                {lane.pointsSum > 0 ? (
                  <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 font-mono font-semibold text-[var(--ink)]">
                    {t("backlog.pointsShort", { points: lane.pointsSum })}
                  </span>
                ) : null}
              </div>
            </header>
            <div className="p-3">
              {lane.items.length === 0 ? (
                <p className="rounded-[var(--radius-control)] border border-dashed border-[var(--border)] px-3 py-4 text-center text-[12px] text-[var(--muted)]">
                  {t("backlog.laneEmpty")}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {lane.items.map((item) => (
                    <BacklogItemCard
                      key={item.id}
                      item={item}
                      compact
                      showPlanning={laneBy !== "sprint"}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
