"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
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
import { mapApiError, taskStatusLabel } from "@/i18n/labels";
import { visibleTaskTitle } from "@/lib/create-task";
import {
  barLayout,
  buildMonthGrid,
  ganttWeekMarkers,
  ganttWindow,
  issueBarSpan,
  statusBarColor,
} from "@/lib/issue-timeline";
import {
  canCreateBacklogTask,
  canPullBacklogItem,
  canTestTask,
} from "@/lib/permissions";
import {
  BOARD_TASK_STATUSES,
  taskStatusOptionsFor,
  type TaskStatus,
} from "@/lib/pull-task";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";
import type { BoardPayload, BoardTask, BoardUnpulledItem } from "./task-types";

const TASK_MIME = "application/x-pms-task";
type KindFilter = "all" | "PBI" | "BUG";
type BoardView = "board" | "list" | "people" | "calendar" | "gantt";

function boardHref(
  projectId: string,
  opts: {
    sprintId?: string;
    kind?: KindFilter;
    owner?: string;
    q?: string;
    view?: BoardView;
  },
) {
  const params = new URLSearchParams();
  if (opts.sprintId) params.set("sprint", opts.sprintId);
  if (opts.kind && opts.kind !== "all") params.set("kind", opts.kind);
  if (opts.owner) params.set("owner", opts.owner);
  if (opts.q?.trim()) params.set("q", opts.q.trim());
  if (opts.view && opts.view !== "board") params.set("view", opts.view);
  const query = params.toString();
  return query
    ? `/projects/${projectId}/board?${query}`
    : `/projects/${projectId}/board`;
}

function allowedBoardMovesFor(
  role: AppRole,
  task: BoardTask,
  userId: string,
): TaskStatus[] {
  const base = taskStatusOptionsFor(role, task.status, task.ownerId, userId);
  const options = new Set<TaskStatus>(base);
  if (canTestTask(role) && task.status === "IN_QA") {
    options.add("DONE");
    options.add("FAILED_QA");
  }
  return [...options].filter((s) => BOARD_TASK_STATUSES.includes(s));
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function TasksBoardView({
  project,
  projects = [],
  sprint,
  sprints,
  tasks,
  unpulled,
  owners = [],
  kindFilter,
  ownerFilter = "",
  query = "",
  view = "board",
  userRole,
  userId,
}: BoardPayload & {
  projects?: ProjectSwitcherOption[];
  kindFilter: KindFilter;
  ownerFilter?: string;
  query?: string;
  view?: BoardView;
  userRole: AppRole;
  userId: string;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const [searchText, setSearchText] = useState(query);

  // Effort prompt dialog state when moving tasks into IN_QA / DONE / FAILED_QA
  const [effortPrompt, setEffortPrompt] = useState<{
    task: BoardTask;
    targetStatus: TaskStatus;
  } | null>(null);
  const [promptEffort, setPromptEffort] = useState("30");
  const [promptNote, setPromptNote] = useState("");
  const [promptError, setPromptError] = useState<string | null>(null);

  const canPull =
    (canPullBacklogItem(userRole) || canCreateBacklogTask(userRole)) &&
    sprint?.state === "ACTIVE";
  const canDrag = sprint?.state === "ACTIVE" && project.status === "ACTIVE";

  async function mutate(
    url: string,
    method: string,
    body?: unknown,
    successKey?: string,
    successValues?: Record<string, string | number>,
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
            : t("tasks.boardTransitionDenied"),
          t,
        ),
      );
      return false;
    }
    if (successKey) toast.success(t(successKey, successValues));
    router.refresh();
    return data as Record<string, unknown>;
  }

  async function pullItem(itemId: string, reopen: boolean) {
    const data = await mutate(
      `/api/backlog-items/${itemId}/tasks`,
      "POST",
      undefined,
      reopen ? "toasts.taskReopened" : "toasts.taskPulled",
    );
    const taskId =
      data && typeof data.task === "object" && data.task !== null
        ? (data.task as { id?: string }).id
        : undefined;
    if (taskId) router.push(`/tasks/${taskId}`);
  }

  async function moveTask(taskId: string, status: TaskStatus) {
    const task = tasks.find((row) => row.id === taskId);
    if (!task || task.status === status) return;
    const allowed = allowedBoardMovesFor(userRole, task, userId);
    if (!allowed.includes(status)) {
      toast.error(t("tasks.boardTransitionDenied"));
      return;
    }
    if (status === "IN_QA" || status === "DONE" || status === "FAILED_QA") {
      setPromptEffort("30");
      setPromptNote("");
      setPromptError(null);
      setEffortPrompt({ task, targetStatus: status });
      return;
    }
    await mutate(
      `/api/tasks/${taskId}/status`,
      "POST",
      { status },
      "toasts.taskMoved",
      { status: taskStatusLabel(status, t) },
    );
  }

  async function onSubmitEffortPrompt(e: FormEvent) {
    e.preventDefault();
    if (!effortPrompt) return;
    const minutes = Number(promptEffort);
    if (!Number.isInteger(minutes) || minutes <= 0) {
      setPromptError(t("errors.qaEffortRequired"));
      return;
    }
    if (effortPrompt.targetStatus === "FAILED_QA" && !promptNote.trim()) {
      setPromptError(t("tasks.qaFailNoteRequired"));
      return;
    }
    const { task, targetStatus } = effortPrompt;
    let url = `/api/tasks/${task.id}/status`;
    let payload: Record<string, unknown> = { status: targetStatus };
    if (targetStatus === "IN_QA" && task.status === "IN_PROGRESS") {
      url = `/api/tasks/${task.id}/complete`;
      payload = { effortMinutes: minutes };
    } else if (
      (targetStatus === "DONE" || targetStatus === "FAILED_QA") &&
      task.status === "IN_QA"
    ) {
      url = `/api/tasks/${task.id}/qa-result`;
      payload = {
        result: targetStatus === "DONE" ? "pass" : "fail",
        qaEffortMinutes: minutes,
        note: promptNote.trim() || undefined,
      };
    } else if (targetStatus === "IN_QA") {
      payload = { status: targetStatus, effortMinutes: minutes };
    } else {
      payload = {
        status: targetStatus,
        qaEffortMinutes: minutes,
        note: promptNote.trim() || undefined,
      };
    }
    const ok = await mutate(url, "POST", payload, "toasts.taskMoved", {
      status: taskStatusLabel(targetStatus, t),
    });
    if (ok) {
      setEffortPrompt(null);
    }
  }

  function onDragStart(e: DragEvent, taskId: string) {
    e.dataTransfer.setData(TASK_MIME, taskId);
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  }

  function allowDrop(e: DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  async function onDropColumn(e: DragEvent, status: TaskStatus) {
    e.preventDefault();
    setDragOver(null);
    const id =
      e.dataTransfer.getData(TASK_MIME) || e.dataTransfer.getData("text/plain");
    if (!id) return;
    await moveTask(id, status);
  }

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    router.push(
      boardHref(project.id, {
        sprintId: sprint?.id,
        kind: kindFilter,
        owner: ownerFilter,
        q: searchText,
        view,
      }),
    );
  }

  const byStatus = new Map<TaskStatus, BoardTask[]>();
  for (const status of BOARD_TASK_STATUSES) {
    byStatus.set(status, []);
  }
  for (const task of tasks) {
    byStatus.get(task.status)?.push(task);
  }

  const kindFilters: Array<{ key: KindFilter; label: string }> = [
    { key: "all", label: t("tasks.filterAllKinds") },
    { key: "PBI", label: t("tasks.filterPbi") },
    { key: "BUG", label: t("tasks.filterBug") },
  ];

  const viewTabs: Array<{ key: BoardView; label: string }> = [
    { key: "board", label: t("tasks.viewBoard") },
    { key: "list", label: t("tasks.viewList") },
    { key: "people", label: t("tasks.viewPeople") },
    { key: "calendar", label: t("tasks.viewCalendar") },
    { key: "gantt", label: t("tasks.viewGantt") },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={project.key}
        title={t("tasks.title")}
        description={t("tasks.subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ProjectSwitcher
              projects={projects}
              currentProjectId={project.id}
              section="board"
            />
            {sprint ? (
              <StatusBadge status={sprint.state} kind="sprint" />
            ) : null}
          </div>
        }
      />

      <ProjectSubNav projectId={project.id} active="board" />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)]">
        <div className="flex flex-wrap gap-1">
          {viewTabs.map((tab) => (
            <HoverPrefetchLink
              key={tab.key}
              href={boardHref(project.id, {
                sprintId: sprint?.id,
                kind: kindFilter,
                owner: ownerFilter,
                q: query,
                view: tab.key,
              })}
              className={cn(
                "border-b-2 px-2.5 py-2 text-[13px] transition-colors",
                view === tab.key
                  ? "border-[var(--primary)] font-medium text-[var(--primary)]"
                  : "border-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]",
              )}
            >
              {tab.label}
            </HoverPrefetchLink>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-1.5">
          {kindFilters.map((item) => (
            <HoverPrefetchLink
              key={item.key}
              href={boardHref(project.id, {
                sprintId: sprint?.id,
                kind: item.key,
                owner: ownerFilter,
                q: query,
                view,
              })}
              className={cn(
                "rounded-[var(--radius-chip)] border px-2.5 py-0.5 text-[12px] transition-colors",
                kindFilter === item.key
                  ? "border-[var(--primary)] bg-[var(--primary-soft)] font-medium text-[var(--primary)]"
                  : "border-[var(--border)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]",
              )}
            >
              {item.label}
            </HoverPrefetchLink>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-[220px] space-y-1">
          <Label htmlFor="board-sprint">{t("tasks.filterSprint")}</Label>
          <Select
            value={sprint?.id ?? ""}
            onValueChange={(value) => {
              router.push(
                boardHref(project.id, {
                  sprintId: value,
                  kind: kindFilter,
                  owner: ownerFilter,
                  q: query,
                  view,
                }),
              );
            }}
            disabled={sprints.length === 0}
          >
            <SelectTrigger id="board-sprint" className="h-8 text-[13px]">
              <SelectValue placeholder={t("tasks.noSprint")} />
            </SelectTrigger>
            <SelectContent>
              {sprints.map((row) => (
                <SelectItem key={row.id} value={row.id}>
                  {row.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {owners.length > 0 ? (
          <div className="w-full max-w-[180px] space-y-1">
            <Label htmlFor="board-owner">{t("tasks.filterOwner")}</Label>
            <Select
              value={ownerFilter || "__all__"}
              onValueChange={(value) => {
                router.push(
                  boardHref(project.id, {
                    sprintId: sprint?.id,
                    kind: kindFilter,
                    owner: value === "__all__" ? "" : value,
                    q: query,
                    view,
                  }),
                );
              }}
            >
              <SelectTrigger id="board-owner" className="h-8 text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{t("tasks.allOwners")}</SelectItem>
                {owners.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <form onSubmit={onSearchSubmit} className="flex items-end gap-1.5">
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t("tasks.searchPlaceholder")}
            className="h-8 w-[200px] text-[13px]"
          />
          <Button type="submit" variant="secondary" size="sm">
            {t("common.search")}
          </Button>
        </form>
      </div>

      {!sprint ? (
        <EmptyState
          title={t("tasks.emptySprint")}
          description={t("tasks.emptySprintHint")}
          action={
            <HoverPrefetchLink
              href={`/projects/${project.id}/sprints`}
              className={buttonVariants()}
            >
              {t("tasks.viewSprints")}
            </HoverPrefetchLink>
          }
        />
      ) : (
        <>
          {view === "board" ? (
            <>
              <section className="rounded-[var(--radius-panel)] border border-[var(--border)]">
                <h2 className="border-b border-[var(--border)] px-3 py-2 text-[13px] font-semibold">
                  {t("tasks.unpulledTitle", { count: unpulled.length })}
                </h2>
                {unpulled.length === 0 ? (
                  <p className="px-3 py-3 text-[13px] text-[var(--muted)]">
                    {t("tasks.unpulledEmpty")}
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border)]">
                    {unpulled.map((item) => (
                      <UnpulledRow
                        key={item.id}
                        item={item}
                        canPull={canPull}
                        pending={pending}
                        onPull={() => pullItem(item.id, false)}
                      />
                    ))}
                  </ul>
                )}
              </section>

              <div className="-mx-3 overflow-x-auto pb-2 sm:-mx-5 lg:-mx-6">
                <div className="flex min-w-max gap-2 px-3 sm:px-5 lg:px-6">
                  {BOARD_TASK_STATUSES.map((status) => {
                    const columnTasks = byStatus.get(status) ?? [];
                    return (
                      <section
                        key={status}
                        className={cn(
                          "flex w-64 shrink-0 flex-col rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]",
                          dragOver === status
                            ? "border-[var(--focus)] ring-2 ring-[var(--focus)]/25"
                            : "",
                        )}
                        onDragOver={
                          canDrag
                            ? (e) => {
                                allowDrop(e);
                                setDragOver((prev) =>
                                  prev === status ? prev : status,
                                );
                              }
                            : undefined
                        }
                        onDragLeave={(e) => {
                          if (
                            !e.currentTarget.contains(
                              e.relatedTarget as Node | null,
                            )
                          ) {
                            setDragOver((prev) =>
                              prev === status ? null : prev,
                            );
                          }
                        }}
                        onDrop={
                          canDrag ? (e) => onDropColumn(e, status) : undefined
                        }
                      >
                        <h2 className="flex items-center justify-between gap-2 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--muted)]">
                          <span>{taskStatusLabel(status, t)}</span>
                          <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink)] border border-[var(--border)]">
                            {columnTasks.length}
                          </span>
                        </h2>
                        <ul className="flex min-h-24 flex-col gap-2 p-2">
                          {columnTasks.map((task) => {
                            const allowedMoves = canDrag
                              ? allowedBoardMovesFor(userRole, task, userId)
                              : [];
                            return (
                              <TaskCard
                                key={task.id}
                                task={task}
                                draggable={
                                  canDrag && !pending && allowedMoves.length > 0
                                }
                                allowedMoves={pending ? [] : allowedMoves}
                                onDragStart={onDragStart}
                                onMove={(next) => void moveTask(task.id, next)}
                              />
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              </div>
            </>
          ) : null}

          {view === "list" ? (
            <TasksListSubView
              tasks={tasks}
              canDrag={canDrag}
              pending={pending}
              userRole={userRole}
              userId={userId}
              onMove={(id, status) => void moveTask(id, status)}
            />
          ) : null}

          {view === "people" ? <TasksPeopleSubView tasks={tasks} /> : null}

          {view === "calendar" ? (
            <TasksCalendarSubView tasks={tasks} sprintStart={sprint.startDate} />
          ) : null}

          {view === "gantt" ? (
            <TasksGanttSubView tasks={tasks} />
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(effortPrompt)}
        onOpenChange={(open) => {
          if (!open && !pending) setEffortPrompt(null);
        }}
      >
        {effortPrompt ? (
          <DialogContent>
            <DialogTitle>{t("tasks.effortPromptTitle")}</DialogTitle>
            <DialogDescription>
              {effortPrompt.task.code} →{" "}
              {taskStatusLabel(effortPrompt.targetStatus, t)}
            </DialogDescription>
            <form onSubmit={onSubmitEffortPrompt} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prompt-effort" required>
                  {effortPrompt.targetStatus === "IN_QA"
                    ? t("tasks.developerEffortLabel")
                    : t("tasks.qaEffortLabel")}
                </Label>
                <Input
                  id="prompt-effort"
                  type="number"
                  min={1}
                  step={1}
                  value={promptEffort}
                  onChange={(e) => setPromptEffort(e.target.value)}
                  required
                />
              </div>
              {effortPrompt.targetStatus === "DONE" ||
              effortPrompt.targetStatus === "FAILED_QA" ? (
                <div className="space-y-1.5">
                  <Label
                    htmlFor="prompt-note"
                    required={effortPrompt.targetStatus === "FAILED_QA"}
                  >
                    {t("tasks.qaNote")}
                  </Label>
                  <Textarea
                    id="prompt-note"
                    value={promptNote}
                    onChange={(e) => setPromptNote(e.target.value)}
                    rows={2}
                  />
                </div>
              ) : null}
              {promptError ? (
                <p className="text-[13px] text-[var(--danger)]">
                  {promptError}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={pending}
                  onClick={() => setEffortPrompt(null)}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </form>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}

function TasksListSubView({
  tasks,
  canDrag,
  pending,
  userRole,
  userId,
  onMove,
}: {
  tasks: BoardTask[];
  canDrag: boolean;
  pending: boolean;
  userRole: AppRole;
  userId: string;
  onMove: (taskId: string, status: TaskStatus) => void;
}) {
  const t = useT();
  if (tasks.length === 0) {
    return <EmptyState title={t("tasks.unpulledEmpty")} />;
  }
  return (
    <div className="-mx-3 overflow-x-auto sm:-mx-5 lg:-mx-6">
      <table className="min-w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-[var(--border)] text-[11px] font-medium text-[var(--muted)]">
            <th className="px-3 py-2 sm:px-5 lg:px-6">{t("tasks.colCode")}</th>
            <th className="px-3 py-2">{t("tasks.colTitle")}</th>
            <th className="hidden px-3 py-2 sm:table-cell">
              {t("tasks.colOwner")}
            </th>
            <th className="hidden px-3 py-2 md:table-cell">
              {t("tasks.colParent")}
            </th>
            <th className="hidden px-3 py-2 lg:table-cell">
              {t("tasks.colStart")}
            </th>
            <th className="px-3 py-2 text-right sm:px-5 lg:px-6">
              {t("tasks.colStatus")}
            </th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const allowedMoves =
              canDrag && !pending
                ? allowedBoardMovesFor(userRole, task, userId)
                : [];
            return (
              <tr
                key={task.id}
                className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--hover)]"
              >
                <td className="px-3 py-2.5 font-mono text-[12px] text-[var(--muted)] sm:px-5 lg:px-6">
                  {task.code}
                </td>
                <td className="px-3 py-2.5">
                  <HoverPrefetchLink
                    href={`/tasks/${task.id}`}
                    className="font-medium text-[var(--ink)] hover:underline"
                  >
                    {visibleTaskTitle(
                      task.title,
                      task.backlogItem.title,
                      t("tasks.entityLabel"),
                    )}
                  </HoverPrefetchLink>
                </td>
                <td className="hidden px-3 py-2.5 text-[var(--muted)] sm:table-cell">
                  {task.owner?.name ?? t("common.unassigned")}
                </td>
                <td className="hidden px-3 py-2.5 md:table-cell">
                  <HoverPrefetchLink
                    href={`/backlog/${task.backlogItem.id}`}
                    className="font-mono text-[12px] text-[var(--primary)] hover:underline"
                  >
                    {task.backlogItem.code}
                  </HoverPrefetchLink>
                </td>
                <td className="hidden px-3 py-2.5 text-[12px] text-[var(--muted)] lg:table-cell">
                  {task.startDate ?? "—"}
                </td>
                <td className="px-3 py-2.5 text-right sm:px-5 lg:px-6">
                  {allowedMoves.length > 0 ? (
                    <div className="inline-flex justify-end">
                      <Select
                        value={task.status}
                        onValueChange={(value) =>
                          onMove(task.id, value as TaskStatus)
                        }
                      >
                        <SelectTrigger
                          aria-label={t("tasks.moveStatus")}
                          className="h-8 w-[140px] text-[12px]"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[task.status, ...allowedMoves].map((s) => (
                            <SelectItem key={s} value={s}>
                              {taskStatusLabel(s, t)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <StatusBadge status={task.status} kind="task" />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TasksPeopleSubView({ tasks }: { tasks: BoardTask[] }) {
  const t = useT();
  const byOwner = new Map<string, { name: string; tasks: BoardTask[] }>();
  for (const task of tasks) {
    const key = task.owner?.id ?? "__unassigned__";
    const name = task.owner?.name ?? t("common.unassigned");
    const existing = byOwner.get(key);
    if (existing) existing.tasks.push(task);
    else byOwner.set(key, { name, tasks: [task] });
  }
  const lanes = [...byOwner.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  if (lanes.length === 0) {
    return <EmptyState title={t("tasks.unpulledEmpty")} />;
  }
  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {lanes.map((lane) => (
        <section
          key={lane.name}
          className="rounded-[var(--radius-panel)] border border-[var(--border)]"
        >
          <h2 className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2 text-[13px] font-semibold">
            <span>{lane.name}</span>
            <span className="font-normal text-[var(--muted)]">
              {lane.tasks.length}
            </span>
          </h2>
          <ul className="divide-y divide-[var(--border)]">
            {lane.tasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-2 px-3 py-2"
              >
                <HoverPrefetchLink
                  href={`/tasks/${task.id}`}
                  className="min-w-0 truncate text-[13px] hover:underline"
                >
                  <span className="font-mono text-[11px] text-[var(--muted)]">
                    {task.code}
                  </span>{" "}
                  {visibleTaskTitle(
                    task.title,
                    task.backlogItem.title,
                    t("tasks.entityLabel"),
                  )}
                </HoverPrefetchLink>
                <StatusBadge status={task.status} kind="task" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function TasksCalendarSubView({
  tasks,
  sprintStart,
}: {
  tasks: BoardTask[];
  sprintStart: string | null;
}) {
  const anchor = sprintStart ? new Date(sprintStart) : new Date();
  const grid = buildMonthGrid(anchor.getFullYear(), anchor.getMonth());
  const byDate = new Map<string, BoardTask[]>();
  for (const task of tasks) {
    const day = task.startDate ?? task.endDate;
    if (!day) continue;
    const key = day.slice(0, 10);
    const list = byDate.get(key) ?? [];
    list.push(task);
    byDate.set(key, list);
  }
  return (
    <div className="grid grid-cols-7 gap-px rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--border)]">
      {grid.map((cell, idx) => {
        const key = cell.dateKey;
        const dayTasks = byDate.get(key) ?? [];
        const dayNum = Number(key.slice(8, 10));
        return (
          <div
            key={`${key}-${idx}`}
            className={cn(
              "min-h-24 bg-[var(--panel)] p-1.5",
              !cell.inMonth && "bg-[var(--surface)] text-[var(--muted)]",
            )}
          >
            <p className="text-[11px] font-medium">{dayNum}</p>
            <ul className="mt-1 space-y-1">
              {dayTasks.map((task) => (
                <li key={task.id}>
                  <HoverPrefetchLink
                    href={`/tasks/${task.id}`}
                    className="block truncate rounded px-1 py-0.5 text-[11px] text-white"
                    style={{ backgroundColor: statusBarColor(task.status) }}
                  >
                    {task.code}
                  </HoverPrefetchLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function TasksGanttSubView({ tasks }: { tasks: BoardTask[] }) {
  const t = useT();
  const rows = tasks.map((task) => ({
    task,
    dates: {
      startDate: task.startDate,
      dueDate: task.endDate,
    },
  }));
  const itemsWithSpans = rows
    .map((row) => ({
      task: row.task,
      span: issueBarSpan(row.dates),
    }))
    .filter(
      (
        row,
      ): row is { task: BoardTask; span: { start: Date; end: Date } } =>
        row.span !== null,
    );
  if (itemsWithSpans.length === 0) {
    return <EmptyState title={t("tasks.unpulledEmpty")} />;
  }
  const win = ganttWindow(rows.map((row) => row.dates));
  const markers = ganttWeekMarkers(win.rangeStart, win.totalDays);
  return (
    <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)]">
      <div className="min-w-[680px]">
        <div className="grid grid-cols-[200px_1fr] border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[11px] font-medium text-[var(--muted)]">
          <span>{t("tasks.colTitle")}</span>
          <div className="relative h-4">
            {markers.map((m) => {
              const leftPct = (m.offsetDays / win.totalDays) * 100;
              const label = toIsoDate(m.weekStart).slice(5);
              return (
                <span
                  key={m.offsetDays}
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{ left: `${leftPct}%` }}
                >
                  {label}
                </span>
              );
            })}
          </div>
        </div>
        <ul className="divide-y divide-[var(--border)]">
          {itemsWithSpans.map(({ task, span }) => {
            const layout = barLayout(span, win.rangeStart, win.totalDays);
            if (!layout) return null;
            return (
              <li
                key={task.id}
                className="grid grid-cols-[200px_1fr] items-center px-3 py-2 text-[12px]"
              >
                <HoverPrefetchLink
                  href={`/tasks/${task.id}`}
                  className="truncate pr-3 font-medium text-[var(--ink)] hover:underline"
                >
                  <span className="font-mono text-[11px] text-[var(--muted)]">
                    {task.code}
                  </span>{" "}
                  {visibleTaskTitle(
                    task.title,
                    task.backlogItem.title,
                    t("tasks.entityLabel"),
                  )}
                </HoverPrefetchLink>
                <div className="relative h-5 rounded bg-[var(--surface)]">
                  <div
                    className="absolute top-0.5 h-4 rounded"
                    style={{
                      left: `${layout.leftPct}%`,
                      width: `${Math.max(layout.widthPct, 2)}%`,
                      backgroundColor: statusBarColor(task.status),
                    }}
                    title={`${task.code}: ${task.status}`}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function UnpulledRow({
  item,
  canPull,
  pending,
  onPull,
}: {
  item: BoardUnpulledItem;
  canPull: boolean;
  pending: boolean;
  onPull: () => void;
}) {
  const t = useT();
  return (
    <li className="flex items-start justify-between gap-2 px-3 py-2">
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
          {item.severity ? <SeverityBadge severity={item.severity} /> : null}
        </div>
      </div>
      {canPull ? (
        <Button type="button" size="sm" disabled={pending} onClick={onPull}>
          {t("tasks.pull")}
        </Button>
      ) : null}
    </li>
  );
}

function TaskCard({
  task,
  draggable,
  allowedMoves,
  onDragStart,
  onMove,
}: {
  task: BoardTask;
  draggable: boolean;
  allowedMoves: TaskStatus[];
  onDragStart: (e: DragEvent, id: string) => void;
  onMove: (status: TaskStatus) => void;
}) {
  const t = useT();
  return (
    <li
      className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-[var(--border-strong)]"
      draggable={draggable}
      onDragStart={draggable ? (e) => onDragStart(e, task.id) : undefined}
    >
      <HoverPrefetchLink
        href={`/tasks/${task.id}`}
        className="block text-[13px] font-medium leading-snug text-[var(--ink)] hover:text-[var(--primary)]"
      >
        {visibleTaskTitle(
          task.title,
          task.backlogItem.title,
          t("tasks.entityLabel"),
        )}
      </HoverPrefetchLink>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--muted)]">
          <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 border border-[var(--border)]">
            {task.code}
          </span>
          {task.backlogItem.severity ? (
            <SeverityBadge severity={task.backlogItem.severity} />
          ) : null}
        </span>
        <span
          title={task.owner?.name ?? t("common.unassigned")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[10px] font-semibold text-[var(--primary)]"
        >
          {(task.owner?.name ?? "?").slice(0, 1).toUpperCase()}
        </span>
      </div>
      <HoverPrefetchLink
        href={`/backlog/${task.backlogItem.id}`}
        className="mt-1.5 block truncate text-[11px] text-[var(--muted)] hover:text-[var(--ink)] hover:underline"
      >
        {task.backlogItem.code} · {task.backlogItem.title}
      </HoverPrefetchLink>
      {allowedMoves.length > 0 ? (
        <div className="mt-2 pt-2 border-t border-[var(--border)]">
          <Select
            value={task.status}
            onValueChange={(value) => onMove(value as TaskStatus)}
          >
            <SelectTrigger
              aria-label={t("tasks.moveStatus")}
              className="h-7 w-full bg-[var(--surface)] px-2 text-[11px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[task.status, ...allowedMoves].map((s) => (
                <SelectItem key={s} value={s}>
                  {taskStatusLabel(s, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      {draggable ? (
        <span className="sr-only">{t("tasks.boardDragHandle")}</span>
      ) : null}
    </li>
  );
}
