"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PlanningBadge } from "@/components/planning-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusBadge } from "@/components/status-badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FormCardBody,
  FormCardFooter,
  FormCardHeader,
  formCardClassName,
} from "@/components/ui/form-card";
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
import { useT } from "@/i18n/locale-provider";
import { mapApiError } from "@/i18n/labels";
import { backlogPlanningState } from "@/lib/backlog-progress";
import {
  canAssignSprintItems,
  canPlanSprint,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";
import type {
  SprintBacklogItem,
  SprintDetail,
  SprintPlannedRef,
} from "./sprint-types";

const ITEM_MIME = "application/x-backlog-item";

export function SprintDetailClient({
  sprint,
  items,
  candidates,
  plannedSprints,
  userRole,
}: {
  sprint: SprintDetail;
  items: SprintBacklogItem[];
  candidates: SprintBacklogItem[];
  plannedSprints: SprintPlannedRef[];
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const canPlan = canPlanSprint(userRole);
  const canAssign = canAssignSprintItems(userRole) && sprint.state !== "CLOSED";
  const [pending, setPending] = useState(false);
  const [unfinished, setUnfinished] = useState<"backlog" | "planned_sprint">(
    "backlog",
  );
  const [targetSprintId, setTargetSprintId] = useState(
    plannedSprints[0]?.id ?? "",
  );
  const [dragOver, setDragOver] = useState<"sprint" | "backlog" | null>(null);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);
  const [editName, setEditName] = useState(sprint.name);
  const [editGoal, setEditGoal] = useState(sprint.goal ?? "");

  const doneCount = items.filter(
    (item) =>
      backlogPlanningState({
        sprintId: item.sprintId,
        sprintCompletedId: item.sprintCompletedId,
        taskStatuses: item.taskStatuses ?? [],
        status: item.status,
      }) === "done",
  ).length;
  const unfinishedCount = items.length - doneCount;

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
          typeof data.error === "string" ? data.error : t("errors.updateFailed"),
          t,
        ),
      );
      return false;
    }
    if (successKey) toast.success(t(successKey));
    router.refresh();
    return data as Record<string, unknown>;
  }

  async function addItems(itemIds: string[]) {
    if (itemIds.length === 0) return;
    await mutate(
      `/api/sprints/${sprint.id}/items`,
      "POST",
      { itemIds },
      "toasts.sprintItemsAssigned",
    );
  }

  async function removeItems(itemIds: string[]) {
    if (itemIds.length === 0) return;
    await mutate(
      `/api/sprints/${sprint.id}/items`,
      "DELETE",
      { itemIds },
      "toasts.sprintItemsRemoved",
    );
  }

  function onDragStart(e: DragEvent, id: string) {
    e.dataTransfer.setData(ITEM_MIME, id);
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
  }

  function allowDrop(e: DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  async function onDropToSprint(e: DragEvent) {
    e.preventDefault();
    setDragOver(null);
    const id =
      e.dataTransfer.getData(ITEM_MIME) || e.dataTransfer.getData("text/plain");
    if (!id || items.some((item) => item.id === id)) return;
    await addItems([id]);
  }

  async function onDropToBacklog(e: DragEvent) {
    e.preventDefault();
    setDragOver(null);
    const id =
      e.dataTransfer.getData(ITEM_MIME) || e.dataTransfer.getData("text/plain");
    if (!id || candidates.some((item) => item.id === id)) return;
    await removeItems([id]);
  }

  async function onStart() {
    await mutate(`/api/sprints/${sprint.id}/start`, "POST", undefined, "toasts.sprintStarted");
  }

  async function onCloseConfirm() {
    setCloseConfirmOpen(false);
    await mutate(
      `/api/sprints/${sprint.id}/close`,
      "POST",
      {
        unfinished,
        ...(unfinished === "planned_sprint" && targetSprintId
          ? { targetSprintId }
          : {}),
      },
      "toasts.sprintClosed",
    );
  }

  function onClose(e: FormEvent) {
    e.preventDefault();
    setCloseConfirmOpen(true);
  }

  async function onSaveMeta(e: FormEvent) {
    e.preventDefault();
    const ok = await mutate(
      `/api/sprints/${sprint.id}`,
      "PATCH",
      {
        name: editName.trim(),
        goal: editGoal.trim(),
      },
      "toasts.sprintUpdated",
    );
    if (ok) setEditingMeta(false);
  }

  const listHref = `/projects/${sprint.project.id}/sprints`;

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { href: listHref, label: t("sprints.title") },
          { label: sprint.name },
        ]}
      />
      <PageHeader
        eyebrow={sprint.project.key}
        title={sprint.name}
        description={t("sprints.datesRange", {
          start: sprint.startDate ?? "—",
          end: sprint.endDate ?? "—",
        })}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={sprint.state} kind="sprint" />
            <HoverPrefetchLink
              href={`/projects/${sprint.project.id}/board?sprint=${sprint.id}`}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("sprints.viewBoard")}
            </HoverPrefetchLink>
          </div>
        }
      />

      {sprint.goal ? (
        <p className="max-w-2xl text-[13px] text-[var(--ink)]">{sprint.goal}</p>
      ) : null}

      {canPlan && sprint.state === "PLANNED" ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onStart} disabled={pending}>
            {t("sprints.start")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => setEditingMeta((v) => !v)}
          >
            {editingMeta ? t("common.cancel") : t("sprints.editDetails")}
          </Button>
        </div>
      ) : null}

      {editingMeta && canPlan && sprint.state === "PLANNED" ? (
        <form onSubmit={onSaveMeta} className={formCardClassName("max-w-xl")}>
          <FormCardHeader
            title={t("sprints.editDetails")}
            description={t("sprints.editDetailsHint")}
          />
          <FormCardBody className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sprint-edit-name">{t("sprints.colName")}</Label>
              <Input
                id="sprint-edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sprint-edit-goal">{t("sprints.fieldGoal")}</Label>
              <Input
                id="sprint-edit-goal"
                value={editGoal}
                onChange={(e) => setEditGoal(e.target.value)}
                maxLength={500}
              />
            </div>
          </FormCardBody>
          <FormCardFooter>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={() => setEditingMeta(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? t("common.saving") : t("common.saveChanges")}
            </Button>
          </FormCardFooter>
        </form>
      ) : null}

      {canPlan && sprint.state !== "CLOSED" ? (
        <form onSubmit={onClose} className={formCardClassName("max-w-2xl")}>
          <FormCardHeader
            title={t("sprints.closeTitle")}
            description={t("sprints.closeHint")}
          />
          <FormCardBody className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="unfinished">{t("sprints.unfinished")}</Label>
              <Select
                value={unfinished}
                onValueChange={(value) =>
                  setUnfinished(value as "backlog" | "planned_sprint")
                }
              >
                <SelectTrigger id="unfinished">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="backlog">
                    {t("sprints.unfinishedBacklog")}
                  </SelectItem>
                  <SelectItem
                    value="planned_sprint"
                    disabled={plannedSprints.length === 0}
                  >
                    {t("sprints.unfinishedPlanned")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {unfinished === "planned_sprint" ? (
              <div className="space-y-1.5">
                <Label htmlFor="target-sprint">
                  {t("sprints.targetSprint")}
                </Label>
                <Select
                  value={targetSprintId}
                  onValueChange={setTargetSprintId}
                  disabled={plannedSprints.length === 0}
                >
                  <SelectTrigger id="target-sprint">
                    <SelectValue placeholder={t("sprints.noPlannedSprint")} />
                  </SelectTrigger>
                  <SelectContent>
                    {plannedSprints.map((row) => (
                      <SelectItem key={row.id} value={row.id}>
                        {row.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </FormCardBody>
          <FormCardFooter>
            <Button type="submit" variant="secondary" disabled={pending}>
              {t("sprints.close")}
            </Button>
          </FormCardFooter>
        </form>
      ) : null}

      <ConfirmDialog
        open={closeConfirmOpen}
        title={t("sprints.closeConfirmTitle", { name: sprint.name })}
        description={t("sprints.closeConfirmBody", {
          name: sprint.name,
          doneCount,
          unfinishedCount,
          destination:
            unfinished === "planned_sprint"
              ? (plannedSprints.find((s) => s.id === targetSprintId)?.name ??
                t("sprints.unfinishedPlanned"))
              : t("sprints.unfinishedBacklog"),
        })}
        confirmLabel={t("sprints.close")}
        cancelLabel={t("common.cancel")}
        danger
        pending={pending}
        onOpenChange={setCloseConfirmOpen}
        onConfirm={onCloseConfirm}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className={cn(
            "rounded-[var(--radius-panel)] border border-[var(--border)]",
            dragOver === "backlog" && canAssign
              ? "border-[var(--focus)] ring-2 ring-[var(--focus)]/25"
              : "",
          )}
          onDragOver={
            canAssign
              ? (e) => {
                  allowDrop(e);
                  setDragOver("backlog");
                }
              : undefined
          }
          onDragLeave={() => setDragOver(null)}
          onDrop={canAssign ? onDropToBacklog : undefined}
        >
          <h2 className="border-b border-[var(--border)] px-3 py-2 text-[13px] font-semibold">
            {t("sprints.masterBacklog")}
          </h2>
          {candidates.length === 0 ? (
            <EmptyState title={t("sprints.noCandidates")} />
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {candidates.map((item) => (
                <BacklogRow
                  key={item.id}
                  item={item}
                  actionLabel={t("sprints.addToSprint")}
                  canAct={canAssign}
                  pending={pending}
                  draggable={canAssign}
                  onDragStart={onDragStart}
                  onAction={() => addItems([item.id])}
                />
              ))}
            </ul>
          )}
        </section>

        <section
          className={cn(
            "rounded-[var(--radius-panel)] border border-[var(--border)]",
            dragOver === "sprint" && canAssign
              ? "border-[var(--focus)] ring-2 ring-[var(--focus)]/25"
              : "",
          )}
          onDragOver={
            canAssign
              ? (e) => {
                  allowDrop(e);
                  setDragOver("sprint");
                }
              : undefined
          }
          onDragLeave={() => setDragOver(null)}
          onDrop={canAssign ? onDropToSprint : undefined}
        >
          <h2 className="border-b border-[var(--border)] px-3 py-2 text-[13px] font-semibold">
            {t("sprints.sprintItems", { count: items.length })}
          </h2>
          {items.length === 0 ? (
            <EmptyState title={t("sprints.noItems")} />
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {items.map((item) => (
                <BacklogRow
                  key={item.id}
                  item={item}
                  actionLabel={t("sprints.removeFromSprint")}
                  canAct={canAssign}
                  pending={pending}
                  draggable={canAssign}
                  onDragStart={onDragStart}
                  onAction={() => removeItems([item.id])}
                  actionVariant="secondary"
                  pulledLabel={
                    item.activeTask
                      ? t("sprints.pulledBy", {
                          name:
                            item.activeTask.owner?.name ??
                            t("common.unassigned"),
                        })
                      : undefined
                  }
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function BacklogRow({
  item,
  actionLabel,
  canAct,
  pending,
  draggable,
  onDragStart,
  onAction,
  actionVariant = "default",
  pulledLabel,
}: {
  item: SprintBacklogItem;
  actionLabel: string;
  canAct: boolean;
  pending: boolean;
  draggable: boolean;
  onDragStart: (e: DragEvent, id: string) => void;
  onAction: () => void;
  actionVariant?: "default" | "secondary";
  pulledLabel?: string;
}) {
  const t = useT();
  return (
    <li
      className="flex items-start justify-between gap-2 px-3 py-2"
      draggable={draggable}
      onDragStart={draggable ? (e) => onDragStart(e, item.id) : undefined}
    >
      <div className="min-w-0">
        <HoverPrefetchLink
          href={`/backlog/${item.id}`}
          className="font-medium text-[var(--ink)] hover:underline"
        >
          <span className="font-mono text-[12px] text-[var(--muted)]">
            {item.code}
          </span>{" "}
          {item.title}
        </HoverPrefetchLink>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <span className="text-[11px] text-[var(--muted)]">{item.kind}</span>
          <PlanningBadge
            state={backlogPlanningState({
              sprintId: item.sprintId,
              sprintCompletedId: item.sprintCompletedId,
              taskStatuses: item.taskStatuses ?? [],
              status: item.status,
            })}
          />
          {item.storyPoints != null ? (
            <span className="text-[11px] text-[var(--muted)]">
              {t("sprints.points", { points: item.storyPoints })}
            </span>
          ) : null}
          {item.severity ? <SeverityBadge severity={item.severity} /> : null}
        </div>
        {(item.activeTasks ?? []).length > 0 ? (
          <ul className="mt-1 space-y-0.5">
            {(item.activeTasks ?? []).map((task) => (
              <li key={task.id} className="flex flex-wrap items-center gap-1">
                <HoverPrefetchLink
                  href={`/tasks/${task.id}`}
                  className="font-mono text-[11px] text-[var(--muted)] hover:underline"
                >
                  {task.code ?? t("tasks.entityLabel")}
                </HoverPrefetchLink>
                <StatusBadge status={task.status} kind="task" />
                <span className="text-[11px] text-[var(--muted)]">
                  {task.owner?.name ?? t("common.unassigned")}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {pulledLabel ? (
          <p className="mt-1 text-[11px] text-[var(--muted)]">{pulledLabel}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {canAct ? (
          <Button
            type="button"
            size="sm"
            variant={actionVariant}
            disabled={pending}
            onClick={onAction}
          >
            {actionLabel}
          </Button>
        ) : null}
      </div>
    </li>
  );
}
