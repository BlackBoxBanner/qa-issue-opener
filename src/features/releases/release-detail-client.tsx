"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PlanningBadge } from "@/components/planning-badge";
import { StatusBadge } from "@/components/status-badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { EmptyState } from "@/components/ui/empty-state";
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
    <div className="space-y-4">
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
        description={t("releases.dateLine", {
          date: release.releaseDate ?? "—",
        })}
      />

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={release.status} kind="release" />
        {canManage
          ? nextStatuses.map((status) => (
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
            ))
          : null}
      </div>

      {canEditDate ? (
        <form
          onSubmit={onSaveDate}
          className="flex max-w-md flex-wrap items-end gap-2"
        >
          <div className="min-w-[180px] flex-1 space-y-1.5">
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
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={pending || !releaseDate || releaseDate === release.releaseDate}
          >
            {pending ? t("common.saving") : t("common.saveChanges")}
          </Button>
        </form>
      ) : null}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">
          {t("releases.assignedItems", { count: items.length })}
        </h2>
        {items.length === 0 ? (
          <EmptyState
            title={t("releases.noAssignedItems")}
            description={t("releases.noAssignedItemsHint")}
          />
        ) : (
          <AssignedTable
            items={items}
            onUnassign={canUnassign ? onUnassignItem : undefined}
            pending={pending}
          />
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">
          {t("releases.assignedTasks", { count: tasks.length })}
        </h2>
        {tasks.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">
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
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">
              {t("releases.candidateTasks", { count: candidateTasks.length })}
            </h2>
            <p className="text-[12px] text-[var(--muted)]">
              {t("releases.candidateHint")}
            </p>
            {candidateTasks.length === 0 ? (
              <p className="text-[13px] text-[var(--muted)]">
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

          <section className="space-y-2">
            <h2 className="text-sm font-semibold">
              {t("releases.candidateItems", { count: candidateItems.length })}
            </h2>
            {candidateItems.length === 0 ? (
              <p className="text-[13px] text-[var(--muted)]">
                {t("releases.noCandidateItems")}
              </p>
            ) : (
              <AssignedTable
                items={candidateItems}
                onAssign={onAssignItem}
                pending={pending}
              />
            )}
          </section>
        </>
      ) : null}

      <p className="flex flex-wrap gap-3 text-[12px] text-[var(--muted)]">
        <HoverPrefetchLink
          href={`/projects/${release.project.id}/sprints`}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "px-0",
          )}
        >
          {t("releases.viewSprints")}
        </HoverPrefetchLink>
        <HoverPrefetchLink
          href={`/projects/${release.project.id}/board`}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "px-0",
          )}
        >
          {t("releases.viewBoard")}
        </HoverPrefetchLink>
      </p>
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
}: {
  items: Array<ReleaseAssignedItem | ReleaseCandidateItem>;
  onAssign?: (id: string) => void;
  onUnassign?: (id: string) => void;
  pending?: boolean;
}) {
  const t = useT();
  const hasAction = Boolean(onAssign || onUnassign);
  return (
    <div className="-mx-3 overflow-x-auto sm:-mx-5 lg:-mx-6">
      <table className="min-w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-[var(--border)] text-[11px] font-medium text-[var(--muted)]">
            <th className="px-3 py-2 sm:px-5 lg:px-6">
              {t("releases.colItem")}
            </th>
            <th className="hidden px-3 py-2 sm:table-cell">
              {t("releases.colSprint")}
            </th>
            <th className="px-3 py-2">{t("releases.colWorkStatus")}</th>
            {hasAction ? <th className="px-3 py-2 sm:px-5 lg:px-6" /> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              className="border-b border-[var(--border)] last:border-b-0"
            >
              <td className="px-3 py-2.5 sm:px-5 lg:px-6">
                <HoverPrefetchLink
                  href={`/backlog/${item.id}`}
                  className="font-medium hover:underline"
                >
                  {item.code}
                </HoverPrefetchLink>
                <p className="line-clamp-1 text-[12px] text-[var(--muted)]">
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
                <td className="px-3 py-2.5 text-right sm:px-5 lg:px-6">
                  {onAssign ? (
                    <Button
                      type="button"
                      size="sm"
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
          ))}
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
    <div className="-mx-3 overflow-x-auto sm:-mx-5 lg:-mx-6">
      <table className="min-w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-[var(--border)] text-[11px] font-medium text-[var(--muted)]">
            <th className="px-3 py-2 sm:px-5 lg:px-6">
              {t("releases.colItem")}
            </th>
            <th className="hidden px-3 py-2 sm:table-cell">
              {t("releases.colSprint")}
            </th>
            <th className="px-3 py-2">{t("releases.colWorkStatus")}</th>
            {hasAction ? <th className="px-3 py-2 sm:px-5 lg:px-6" /> : null}
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr
              key={task.id}
              className="border-b border-[var(--border)] last:border-b-0"
            >
              <td className="px-3 py-2.5 sm:px-5 lg:px-6">
                <HoverPrefetchLink
                  href={`/tasks/${task.id}`}
                  className="font-medium hover:underline"
                >
                  <span className="font-mono text-[12px] text-[var(--muted)]">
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
              <td className="hidden px-3 py-2.5 text-[var(--muted)] sm:table-cell">
                {task.sprint.name}
              </td>
              <td className="px-3 py-2.5">
                <StatusBadge status={task.status} kind="task" />
              </td>
              {hasAction ? (
                <td className="px-3 py-2.5 text-right sm:px-5 lg:px-6">
                  {onAssign ? (
                    <Button
                      type="button"
                      size="sm"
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
