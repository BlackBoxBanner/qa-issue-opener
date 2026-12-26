"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckSquare, KanbanSquare, Package } from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PlanningBadge } from "@/components/planning-badge";
import { StatusBadge } from "@/components/status-badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DetailCard,
  DetailLayout,
  DetailRow,
} from "@/components/ui/detail-layout";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FormCardBody,
  FormCardFooter,
  FormCardHeader,
  formCardClassName,
} from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { useT } from "@/i18n/locale-provider";
import { mapApiError } from "@/i18n/labels";
import { visibleTaskTitle } from "@/lib/create-task";
import { backlogPlanningState } from "@/lib/backlog-progress";
import { canManageReleases, canPlanReleaseDate } from "@/lib/permissions";
import { nextReleaseStatuses, type ReleaseStatus } from "@/lib/release-rules";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";
import type {
  ReleaseAssignedItem,
  ReleaseAssignedTask,
  ReleaseCandidateItem,
  ReleaseDetail,
} from "./release-types";

export function ReleaseDetailClient({
  release,
  tasks,
  items,
  candidateTasks,
  candidateItems,
  userRole,
}: {
  release: ReleaseDetail;
  tasks: ReleaseAssignedTask[];
  items: ReleaseAssignedItem[];
  candidateTasks: ReleaseAssignedTask[];
  candidateItems: ReleaseCandidateItem[];
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const canManage = canManageReleases(userRole);
  const canEditDate =
    canPlanReleaseDate(userRole) && release.status === "PLANNED";
  const canAssign = canManage && release.status !== "CANCELLED";
  const canUnassign = canManage && release.status === "PLANNED";
  const nextStatuses = nextReleaseStatuses(release.status);
  const [pending, setPending] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState<ReleaseStatus | null>(
    null,
  );
  const [releaseDate, setReleaseDate] = useState(release.releaseDate ?? "");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const validSelectedIds = selectedItemIds.filter((id) =>
    candidateItems.some((item) => item.id === id),
  );

  async function mutate(
    url: string,
    method: string,
    body?: unknown,
    successKey?: string,
  ) {
    setPending(true);
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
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
    if (successKey) toast.success(t(successKey));
    router.refresh();
  }

  function onAssignTask(taskId: string) {
    void mutate(
      `/api/releases/${release.id}/assign`,
      "POST",
      { taskIds: [taskId] },
      "toasts.releaseAssigned",
    );
  }

  function onAssignItem(itemId: string) {
    void mutate(
      `/api/releases/${release.id}/assign`,
      "POST",
      { backlogItemIds: [itemId] },
      "toasts.releaseAssigned",
    );
    setSelectedItemIds((prev) => prev.filter((id) => id !== itemId));
  }

  function onAssignSelectedItems() {
    if (validSelectedIds.length === 0) return;
    void mutate(
      `/api/releases/${release.id}/assign`,
      "POST",
      { backlogItemIds: validSelectedIds },
      "toasts.releaseAssigned",
    );
    setSelectedItemIds([]);
  }

  function toggleItemSelection(itemId: string) {
    setSelectedItemIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId],
    );
  }

  function toggleSelectAllItems() {
    if (validSelectedIds.length === candidateItems.length) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(candidateItems.map((item) => item.id));
    }
  }

  function onUnassignTask(taskId: string) {
    void mutate(
      `/api/releases/${release.id}/assign`,
      "DELETE",
      { taskIds: [taskId] },
      "toasts.releaseUnassigned",
    );
  }

  function onUnassignItem(itemId: string) {
    void mutate(
      `/api/releases/${release.id}/assign`,
      "DELETE",
      { backlogItemIds: [itemId] },
      "toasts.releaseUnassigned",
    );
  }

  function onStatus(status: ReleaseStatus) {
    setConfirmStatus(null);
    void mutate(
      `/api/releases/${release.id}`,
      "PATCH",
      { status },
      status === "SHIPPED" ? "toasts.releaseShipped" : "toasts.releaseUpdated",
    );
  }

  function onSaveDate(e: FormEvent) {
    e.preventDefault();
    if (!releaseDate) return;
    void mutate(
      `/api/releases/${release.id}`,
      "PATCH",
      { releaseDate },
      "toasts.releaseUpdated",
    );
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          {
            href: `/projects/${release.project.id}/releases`,
            label: t("releases.title"),
          },
          { label: release.name },
        ]}
      />

      <PageHeader
        eyebrow={release.project.key}
        title={release.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={release.status} kind="release" />
            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--muted)]">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              {t("releases.dateLine", {
                date: release.releaseDate ?? "—",
              })}
            </span>
          </span>
        }
        actions={
          canManage && nextStatuses.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {nextStatuses.map((status) => (
                <Button
                  key={status}
                  type="button"
                  variant={status === "CANCELLED" ? "outline" : "default"}
                  size="sm"
                  disabled={pending}
                  onClick={() => setConfirmStatus(status)}
                >
                  {status === "SHIPPED"
                    ? t("releases.markShipped")
                    : t("releases.markCancelled")}
                </Button>
              ))}
            </div>
          ) : null
        }
      />

      <DetailLayout
        sidebar={
          <>
            <DetailCard title={t("common.details")}>
              <DetailRow label={t("releases.colStatus")}>
                <StatusBadge status={release.status} kind="release" />
              </DetailRow>
              <DetailRow label={t("tickets.project")}>
                <HoverPrefetchLink
                  href={`/projects/${release.project.id}`}
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  {release.project.key} · {release.project.name}
                </HoverPrefetchLink>
              </DetailRow>
              <DetailRow label={t("releases.fieldDate")}>
                <span className="font-mono text-[12px]">
                  {release.releaseDate ?? "—"}
                </span>
              </DetailRow>
              <DetailRow label={t("releases.colItems")}>
                <span className="tabular-nums text-[12px]">
                  {t("releases.counts", {
                    items: items.length,
                    tasks: tasks.length,
                  })}
                </span>
              </DetailRow>
            </DetailCard>

            {canEditDate ? (
              <form onSubmit={onSaveDate} className={formCardClassName()}>
                <FormCardHeader
                  title={t("releases.fieldDate")}
                  description={t("releases.editDateHint")}
                />
                <FormCardBody className="p-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="release-detail-date">
                      {t("releases.fieldDate")}
                    </Label>
                    <DatePicker
                      id="release-detail-date"
                      value={releaseDate}
                      onChange={setReleaseDate}
                      clearable={false}
                    />
                  </div>
                </FormCardBody>
                <FormCardFooter className="px-4 py-2.5">
                  <Button
                    type="submit"
                    size="sm"
                    variant="secondary"
                    disabled={
                      pending ||
                      !releaseDate ||
                      releaseDate === release.releaseDate
                    }
                  >
                    {pending ? t("common.saving") : t("common.saveChanges")}
                  </Button>
                </FormCardFooter>
              </form>
            ) : null}

            <div className="flex flex-col gap-1.5 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-3">
              <HoverPrefetchLink
                href={`/projects/${release.project.id}/sprints`}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "w-full justify-start gap-2",
                )}
              >
                <CalendarDays className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                {t("releases.viewSprints")}
              </HoverPrefetchLink>
              <HoverPrefetchLink
                href={`/projects/${release.project.id}/board`}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "w-full justify-start gap-2",
                )}
              >
                <KanbanSquare className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                {t("releases.viewBoard")}
              </HoverPrefetchLink>
            </div>
          </>
        }
        main={
          <>
            <section className={formCardClassName()}>
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Package
                    className="h-3.5 w-3.5 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                    {t("releases.assignedItems", { count: items.length })}
                  </h2>
                </div>
              </div>
              {items.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title={t("releases.noAssignedItems")}
                    description={t("releases.noAssignedItemsHint")}
                  />
                </div>
              ) : (
                <AssignedTable
                  items={items}
                  onUnassign={canUnassign ? onUnassignItem : undefined}
                  pending={pending}
                />
              )}
            </section>

            <section className={formCardClassName()}>
              <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <CheckSquare
                  className="h-3.5 w-3.5 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                  {t("releases.assignedTasks", { count: tasks.length })}
                </h2>
              </div>
              {tasks.length === 0 ? (
                <p className="px-4 py-5 text-[13px] text-[var(--muted)]">
                  {t("releases.noAssignedTasks")}
                </p>
              ) : (
                <TaskTable
                  tasks={tasks}
                  onUnassign={canUnassign ? onUnassignTask : undefined}
                  pending={pending}
                />
              )}
            </section>

            {canAssign ? (
              <>
                <section className={formCardClassName()}>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                    <div>
                      <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                        {t("releases.candidateItems", {
                          count: candidateItems.length,
                        })}
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                        {t("releases.candidateHint")}
                      </p>
                    </div>
                    {validSelectedIds.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                          {t("releases.selectedCount", {
                            count: validSelectedIds.length,
                          })}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={pending}
                          onClick={() => setSelectedItemIds([])}
                        >
                          {t("releases.clearSelection")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={pending}
                          onClick={onAssignSelectedItems}
                        >
                          {t("releases.assignSelected", {
                            count: validSelectedIds.length,
                          })}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  {candidateItems.length === 0 ? (
                    <p className="px-4 py-5 text-[13px] text-[var(--muted)]">
                      {t("releases.noCandidateItems")}
                    </p>
                  ) : (
                    <AssignedTable
                      items={candidateItems}
                      onAssign={onAssignItem}
                      pending={pending}
                      selectedIds={validSelectedIds}
                      onToggleSelect={toggleItemSelection}
                      onToggleSelectAll={toggleSelectAllItems}
                    />
                  )}
                </section>

                <section className={formCardClassName()}>
                  <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                    <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                      {t("releases.candidateTasks", {
                        count: candidateTasks.length,
                      })}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                      {t("releases.candidateHint")}
                    </p>
                  </div>
                  {candidateTasks.length === 0 ? (
                    <p className="px-4 py-5 text-[13px] text-[var(--muted)]">
                      {t("releases.noCandidates")}
                    </p>
                  ) : (
                    <TaskTable
                      tasks={candidateTasks}
                      onAssign={onAssignTask}
                      pending={pending}
                    />
                  )}
                </section>
              </>
            ) : null}
          </>
        }
      />

      <ConfirmDialog
        open={confirmStatus !== null}
        title={
          confirmStatus === "SHIPPED"
            ? t("releases.shipConfirmTitle")
            : t("releases.cancelConfirmTitle")
        }
        description={
          confirmStatus === "SHIPPED"
            ? t("releases.shipConfirmBody", { name: release.name })
            : t("releases.cancelConfirmBody", { name: release.name })
        }
        confirmLabel={
          confirmStatus === "SHIPPED"
            ? t("releases.markShipped")
            : t("releases.markCancelled")
        }
        cancelLabel={t("common.cancel")}
        danger={confirmStatus === "CANCELLED"}
        pending={pending}
        onOpenChange={(open) => {
          if (!open) setConfirmStatus(null);
        }}
        onConfirm={() => {
          if (confirmStatus) onStatus(confirmStatus);
        }}
      />
    </div>
  );
}

function sprintLabel(item: {
  sprint: { id: string; name: string } | null;
  sprintCompleted: { id: string; name: string } | null;
}) {
  return item.sprint?.name ?? item.sprintCompleted?.name ?? "—";
}

function AssignedTable({
  items,
  onAssign,
  onUnassign,
  pending,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
}: {
  items: Array<ReleaseAssignedItem | ReleaseCandidateItem>;
  onAssign?: (id: string) => void;
  onUnassign?: (id: string) => void;
  pending?: boolean;
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
}) {
  const t = useT();
  const hasAction = Boolean(onAssign || onUnassign);
  const selectable = Boolean(selectedIds && onToggleSelect && onToggleSelectAll);
  const allSelected =
    selectable &&
    items.length > 0 &&
    items.every((item) => selectedIds!.includes(item.id));
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface)]/50 text-[11px] font-medium text-[var(--muted)]">
            {selectable ? (
              <th className="w-9 py-2 pl-4">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  aria-label={t("releases.selectAllItems")}
                  className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
                />
              </th>
            ) : null}
            <th className={cn("py-2 pr-3", selectable ? "pl-3" : "pl-4")}>
              {t("releases.colItem")}
            </th>
            <th className="hidden px-3 py-2 sm:table-cell">
              {t("releases.colSprint")}
            </th>
            <th className="px-3 py-2">{t("releases.colWorkStatus")}</th>
            {hasAction ? <th className="py-2 pl-3 pr-4" /> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const checked = selectable && selectedIds!.includes(item.id);
            return (
              <tr
                key={item.id}
                className={cn(
                  "border-b border-[var(--border)] transition-colors last:border-b-0 hover:bg-[var(--hover)]",
                  checked && "bg-[var(--primary-soft)]",
                )}
              >
                {selectable ? (
                  <td className="w-9 py-2.5 pl-4">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleSelect!(item.id)}
                      aria-label={item.code}
                      className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
                    />
                  </td>
                ) : null}
                <td className={cn("py-2.5 pr-3", selectable ? "pl-3" : "pl-4")}>
                  <HoverPrefetchLink
                    href={`/backlog/${item.id}`}
                    className="font-mono text-[12px] font-semibold text-[var(--primary)] hover:underline"
                  >
                    {item.code}
                  </HoverPrefetchLink>
                  <p className="line-clamp-1 text-[12px] text-[var(--ink)]">
                    {item.title}
                  </p>
                </td>
                <td className="hidden px-3 py-2.5 font-mono text-[12px] text-[var(--muted)] sm:table-cell">
                  {sprintLabel(item)}
                </td>
                <td className="px-3 py-2.5">
                  <PlanningBadge
                    state={backlogPlanningState({
                      sprintId: item.sprintId,
                      sprintCompletedId: item.sprintCompletedId,
                      taskStatuses: item.taskStatuses ?? [],
                      status: item.status,
                    })}
                    sprintName={item.sprint?.name ?? item.sprintCompleted?.name}
                  />
                </td>
                {hasAction ? (
                  <td className="py-2.5 pl-3 pr-4 text-right">
                    {onAssign ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => onAssign(item.id)}
                      >
                        {t("releases.assign")}
                      </Button>
                    ) : onUnassign ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => onUnassign(item.id)}
                      >
                        {t("releases.unassign")}
                      </Button>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TaskTable({
  tasks,
  onAssign,
  onUnassign,
  pending,
}: {
  tasks: ReleaseAssignedTask[];
  onAssign?: (id: string) => void;
  onUnassign?: (id: string) => void;
  pending?: boolean;
}) {
  const t = useT();
  const hasAction = Boolean(onAssign || onUnassign);
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface)]/50 text-[11px] font-medium text-[var(--muted)]">
            <th className="py-2 pl-4 pr-3">{t("releases.colItem")}</th>
            <th className="hidden px-3 py-2 sm:table-cell">
              {t("releases.colSprint")}
            </th>
            <th className="px-3 py-2">{t("releases.colWorkStatus")}</th>
            {hasAction ? <th className="py-2 pl-3 pr-4" /> : null}
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr
              key={task.id}
              className="border-b border-[var(--border)] transition-colors last:border-b-0 hover:bg-[var(--hover)]"
            >
              <td className="py-2.5 pl-4 pr-3">
                <HoverPrefetchLink
                  href={`/tasks/${task.id}`}
                  className="font-medium text-[var(--ink)] hover:underline"
                >
                  <span className="font-mono text-[12px] font-semibold text-[var(--primary)]">
                    {task.code}
                  </span>{" "}
                  {visibleTaskTitle(
                    task.title,
                    task.backlogItem.title,
                    t("tasks.entityLabel"),
                  )}
                </HoverPrefetchLink>
                <p className="line-clamp-1 text-[12px] text-[var(--muted)]">
                  {t("tasks.parentBanner")}: {task.backlogItem.code}{" "}
                  {task.backlogItem.title}
                </p>
              </td>
              <td className="hidden px-3 py-2.5 font-mono text-[12px] text-[var(--muted)] sm:table-cell">
                {task.sprint?.name ?? "—"}
              </td>
              <td className="px-3 py-2.5">
                <StatusBadge status={task.status} kind="task" />
              </td>
              {hasAction ? (
                <td className="py-2.5 pl-3 pr-4 text-right">
                  {onAssign ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={pending}
                      onClick={() => onAssign(task.id)}
                    >
                      {t("releases.assign")}
                    </Button>
                  ) : onUnassign ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={pending}
                      onClick={() => onUnassign(task.id)}
                    >
                      {t("releases.unassign")}
                    </Button>
                  ) : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
