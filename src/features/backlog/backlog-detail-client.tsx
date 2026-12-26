"use client";

import { FormEvent, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ClipboardList,
  FileText,
  History,
  Link2,
  Pencil,
  Plus,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { toast } from "sonner";
import { CopyBacklogPromptButton } from "@/components/copy-backlog-prompt-button";
import { ProjectContextSync } from "@/components/layout/active-project-context";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { PlanningBadge } from "@/components/planning-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusBadge } from "@/components/status-badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DetailCard,
  DetailLayout,
  DetailRow,
} from "@/components/ui/detail-layout";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FormCardBody,
  FormCardFooter,
  FormCardHeader,
  formCardClassName,
} from "@/components/ui/form-card";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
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
import { useLocale, useT } from "@/i18n/locale-provider";
import {
  localizedIssueScopes,
  mapApiError,
  statusLabel,
  taskStatusLabel,
} from "@/i18n/labels";
import {
  ISSUE_STATUS_VALUES,
  type AppIssueScope,
  type AppIssueStatus,
  type AppRole,
} from "@/lib/types";
import { STORY_POINT_VALUES } from "@/lib/backlog-rank";
import {
  backlogPlanningState,
  countPlannedTasks,
} from "@/lib/backlog-progress";
import type { TicketUserOption } from "@/lib/services/ticket-users";
import {
  canAssignBug,
  canChangeBacklogStatus,
  canCopyAgentPrompt,
  canCreateBacklogTask,
  canEditBugFields,
  canEditPbiRequirements,
  canManageEpics,
} from "@/lib/permissions";
import {
  defaultTaskStatus,
  defaultTaskTitle,
  taskKindForRole,
  visibleTaskTitle,
} from "@/lib/create-task";
import { TASK_STATUS_VALUES, type TaskStatus } from "@/lib/pull-task";
import { WORK_SEVERITY_VALUES } from "@/lib/severity";
import type { BacklogDetail, BacklogEpicRef } from "./backlog-types";

const NONE = "__none__";

export function BacklogDetailClient({
  item,
  epics,
  users = [],
  linkedRequirements = [],
  userId,
  userRole,
  chatSlot,
}: {
  item: BacklogDetail;
  epics: BacklogEpicRef[];
  users?: TicketUserOption[];
  linkedRequirements?: Array<{
    id: string;
    funcReqId: string;
    pageModule: string;
    title: string;
    workItemType: string;
    affectedAudience: string | null;
  }>;
  userId: string;
  userRole: AppRole;
  chatSlot?: ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const canPbi = canEditPbiRequirements(userRole) && item.kind === "PBI";
  const canBug = canEditBugFields(userRole) && item.kind === "BUG";
  const canAssign = canAssignBug(userRole) && item.kind === "BUG";
  const canChangeStatus = canChangeBacklogStatus(userRole);
  const canEpic = canManageEpics(userRole);
  const planning = backlogPlanningState({
    sprintId: item.sprintId,
    sprintCompletedId: item.sprintCompletedId,
    taskStatuses: item.taskStatuses ?? [],
    totalTaskCount: countPlannedTasks(item.tasks ?? []),
    status: item.status,
  });

  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [userStory, setUserStory] = useState(item.userStory);
  const [functionalRequirements, setFunctionalRequirements] = useState(
    item.functionalRequirements,
  );
  const [acceptanceCriteria, setAcceptanceCriteria] = useState(
    item.acceptanceCriteria ?? "",
  );
  const [nonFunctionalRequirements, setNonFunctionalRequirements] = useState(
    item.nonFunctionalRequirements ?? "",
  );
  const [outOfScope, setOutOfScope] = useState(item.outOfScope ?? "");
  const [pbiScope, setPbiScope] = useState<AppIssueScope | "">(
    item.scope ?? "",
  );
  const [storyPoints, setStoryPoints] = useState(
    item.storyPoints != null ? String(item.storyPoints) : "",
  );
  const [effortEstimateMinutes, setEffortEstimateMinutes] = useState(
    item.effortEstimate != null ? String(item.effortEstimate) : "",
  );
  const [epicId, setEpicId] = useState(item.epicId ?? "");
  const [reproductionSteps, setReproductionSteps] = useState(
    item.reproductionSteps,
  );
  const [expectedResult, setExpectedResult] = useState(item.expectedResult);
  const [actualResult, setActualResult] = useState(item.actualResult);
  const [findings, setFindings] = useState(item.findings);
  const [scope, setScope] = useState(item.scope ?? "OTHER");
  const [severity, setSeverity] = useState(item.severity ?? "");
  const [bugStatus, setBugStatus] = useState<AppIssueStatus>(
    item.status ?? "OPEN",
  );
  const [bugAssigneeId, setBugAssigneeId] = useState(
    item.assignee?.id ?? "",
  );
  const [mediaUrls, setMediaUrls] = useState(
    item.mediaUrls.length > 0 ? item.mediaUrls : [""],
  );
  const canCreateTask =
    canCreateBacklogTask(userRole) && item.sprint?.state !== "CLOSED";
  const myActiveTask = (item.tasks ?? []).find(
    (task) =>
      task.owner?.id === userId &&
      task.status !== "DONE" &&
      task.status !== "CANCELLED",
  );
  const defaultRoleTaskStatus = defaultTaskStatus(taskKindForRole(userRole));
  const createInitialDraft = (forPlanning: boolean, key?: string) => ({
    key: key ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "",
    description: forPlanning ? "" : item.description || item.title,
    ownerId: forPlanning ? NONE : userId,
    status: forPlanning ? ("TODO" as TaskStatus) : defaultRoleTaskStatus,
  });
  const [taskDrafts, setTaskDrafts] = useState(() => [
    createInitialDraft(Boolean(myActiveTask), "initial-draft"),
  ]);
  const [taskLinks, setTaskLinks] = useState<string[]>([""]);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [editingRequirement, setEditingRequirement] = useState(false);

  function openCreateTaskDialog() {
    setError(null);
    setTaskDrafts([createInitialDraft(Boolean(myActiveTask))]);
    setTaskLinks([""]);
    setCreateTaskOpen(true);
  }

  function updateTaskDraft(
    key: string,
    patch: Partial<{
      title: string;
      description: string;
      ownerId: string;
      status: TaskStatus;
    }>,
  ) {
    setTaskDrafts((prev) =>
      prev.map((draft) => {
        if (draft.key !== key) return draft;
        const next = { ...draft, ...patch };
        if (patch.ownerId === NONE && patch.status === undefined) {
          if (draft.status === defaultRoleTaskStatus) {
            next.status = "TODO";
          }
        } else if (
          patch.ownerId &&
          patch.ownerId !== NONE &&
          patch.status === undefined
        ) {
          if (draft.status === "TODO" && draft.ownerId === NONE) {
            next.status = defaultRoleTaskStatus;
          }
        }
        return next;
      }),
    );
  }

  function addTaskDraft() {
    setTaskDrafts((prev) => [...prev, createInitialDraft(true)]);
  }

  function removeTaskDraft(key: string) {
    setTaskDrafts((prev) =>
      prev.length <= 1 ? prev : prev.filter((draft) => draft.key !== key),
    );
  }

  async function patch(body: unknown, successKey: string) {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/backlog-items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.updateFailed"),
          t,
        ),
      );
      return false;
    }
    toast.success(t(successKey));
    router.refresh();
    return true;
  }

  async function onChangeStatus(next: AppIssueStatus) {
    if (next === item.status) return;
    const prev = bugStatus;
    setBugStatus(next);
    const ok = await patch({ status: next }, "toasts.backlogUpdated");
    if (!ok) {
      setBugStatus(prev);
    }
  }

  async function onSavePbi(e: FormEvent) {
    e.preventDefault();
    const minutes = effortEstimateMinutes.trim();
    const ok = await patch(
      {
        title,
        description,
        userStory,
        functionalRequirements,
        acceptanceCriteria,
        nonFunctionalRequirements,
        outOfScope,
        scope: pbiScope === "" ? undefined : pbiScope,
        mediaUrls: cleanMediaUrls(mediaUrls),
        storyPoints: storyPoints === "" ? null : Number(storyPoints),
        effortEstimateHours:
          minutes === "" ? null : Number.parseInt(minutes, 10) / 60,
        epicId: epicId === "" ? null : epicId,
        severity: severity === "" ? null : severity,
      },
      "toasts.backlogUpdated",
    );
    if (ok) setEditingRequirement(false);
  }

  async function onSaveBug(e: FormEvent) {
    e.preventDefault();
    const ok = await patch(
      {
        title,
        description,
        reproductionSteps,
        expectedResult,
        actualResult,
        findings,
        scope,
        severity: severity === "" ? null : severity,
        status: bugStatus !== item.status ? bugStatus : undefined,
        assigneeId:
          canAssign && bugAssigneeId !== (item.assignee?.id ?? "")
            ? bugAssigneeId || null
            : undefined,
        mediaUrls: cleanMediaUrls(mediaUrls),
        epicId: canEpic ? (epicId === "" ? null : epicId) : undefined,
      },
      "toasts.backlogUpdated",
    );
    if (ok) setEditingRequirement(false);
  }

  async function onCreateTask(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const cleanedLinks = cleanMediaUrls(taskLinks);
    const isBatch = taskDrafts.length > 1;
    const payload = isBatch
      ? {
          tasks: taskDrafts.map((draft) => ({
            title: draft.title.trim() || undefined,
            description: draft.description.trim() || undefined,
            ownerId: draft.ownerId === NONE ? null : draft.ownerId,
            status: draft.status,
            allowMultiple: true,
          })),
        }
      : {
          title: taskDrafts[0]?.title.trim() || undefined,
          description: taskDrafts[0]?.description.trim() || undefined,
          relatedLinks: cleanedLinks,
          ownerId:
            taskDrafts[0]?.ownerId === NONE
              ? null
              : (taskDrafts[0]?.ownerId ?? userId),
          status: taskDrafts[0]?.status,
          allowMultiple: true,
        };
    const res = await fetch(`/api/backlog-items/${item.id}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.failedToCreateTask"),
          t,
        ),
      );
      return;
    }
    setCreateTaskOpen(false);
    if (isBatch) {
      toast.success(
        t("toasts.tasksCreated", {
          count: Array.isArray(data.tasks)
            ? data.tasks.length
            : taskDrafts.length,
        }),
      );
      router.refresh();
      return;
    }
    toast.success(t("toasts.taskPulled"));
    const createdOwnerId = taskDrafts[0]?.ownerId;
    const taskId =
      typeof data.task === "object" && data.task !== null
        ? (data.task as { id?: string }).id
        : undefined;
    if (taskId && createdOwnerId === userId) router.push(`/tasks/${taskId}`);
    else router.refresh();
  }

  const listHref = `/projects/${item.project.id}/backlog`;

  return (
    <div className="space-y-5">
      <ProjectContextSync projectId={item.project.id} />
      <Breadcrumbs
        items={[
          { href: listHref, label: t("nav.backlog") },
          { label: item.code },
        ]}
      />
      <PageHeader
        eyebrow={`${t("backlog.entityLabel")} · ${item.project.key} · ${item.code}`}
        title={item.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
              {item.kind === "PBI"
                ? t("backlog.filterPbi")
                : t("backlog.filterBug")}
            </span>
            <PlanningBadge state={planning} />
            <StatusBadge status={item.status} kind="issue" />
            {item.severity ? <SeverityBadge severity={item.severity} /> : null}
            {item.sprint ? (
              <HoverPrefetchLink
                href={`/sprints/${item.sprint.id}`}
                className="text-[12px] text-[var(--muted)] hover:text-[var(--primary)] hover:underline"
              >
                {item.sprint.name}
              </HoverPrefetchLink>
            ) : null}
          </span>
        }
        actions={
          canCopyAgentPrompt(userRole) ? (
            <CopyBacklogPromptButton itemId={item.id} />
          ) : undefined
        }
      />

      {error ? (
        <p className="text-[13px] text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <DetailLayout
        sidebar={
          <DetailCard title={t("common.details")}>
            <DetailRow label={t("backlog.colKind")}>
              {item.kind === "PBI"
                ? t("backlog.filterPbi")
                : t("backlog.filterBug")}
            </DetailRow>
            <DetailRow label={t("backlog.colPlanning")}>
              <PlanningBadge state={planning} />
            </DetailRow>
            <DetailRow label={t("backlog.colStatus")}>
              {canChangeStatus ? (
                <Select
                  value={bugStatus}
                  disabled={pending}
                  onValueChange={(value) =>
                    void onChangeStatus(value as AppIssueStatus)
                  }
                >
                  <SelectTrigger
                    aria-label={t("backlog.colStatus")}
                    className="h-8 text-[12px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ISSUE_STATUS_VALUES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {statusLabel(s, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <StatusBadge status={item.status} kind="issue" />
              )}
            </DetailRow>
            <DetailRow label={t("tickets.project")}>
              <HoverPrefetchLink
                href={`/projects/${item.project.id}`}
                className="font-medium text-[var(--primary)] hover:underline"
              >
                {item.project.key}
              </HoverPrefetchLink>
            </DetailRow>
            {item.epic ? (
              <DetailRow label={t("backlog.epic")}>{item.epic.title}</DetailRow>
            ) : null}
            {item.sprint ? (
              <DetailRow label={t("tasks.filterSprint")}>
                <HoverPrefetchLink
                  href={`/sprints/${item.sprint.id}`}
                  className="text-[var(--primary)] hover:underline"
                >
                  {item.sprint.name}
                </HoverPrefetchLink>
              </DetailRow>
            ) : null}
            {item.sprintCompleted ? (
              <DetailRow label={t("backlog.sprintCompletedLabel")}>
                <HoverPrefetchLink
                  href={`/sprints/${item.sprintCompleted.id}`}
                  className="hover:underline"
                >
                  {item.sprintCompleted.name}
                </HoverPrefetchLink>
              </DetailRow>
            ) : null}
            {item.release ? (
              <DetailRow label={t("backlog.releaseLabel")}>
                <HoverPrefetchLink
                  href={`/releases/${item.release.id}`}
                  className="text-[var(--primary)] hover:underline"
                >
                  {item.release.name}
                </HoverPrefetchLink>
              </DetailRow>
            ) : null}
            {item.severity ? (
              <DetailRow label={t("tickets.severity")}>
                <SeverityBadge severity={item.severity} />
              </DetailRow>
            ) : null}
            {item.storyPoints != null ? (
              <DetailRow label={t("tickets.storyPoints")}>
                {item.storyPoints}
              </DetailRow>
            ) : null}
            {item.kind === "PBI" && item.effortEstimate != null ? (
              <DetailRow label={t("tickets.effortEstimate")}>
                {t("tickets.effortMinutes", { minutes: item.effortEstimate })}
              </DetailRow>
            ) : null}
            {item.scope ? (
              <DetailRow label={t("issues.colScope")}>
                {localizedIssueScopes(t).find((o) => o.value === item.scope)
                  ?.label ?? item.scope}
              </DetailRow>
            ) : null}
            {item.assignee ? (
              <DetailRow label={t("backlog.bugAssignee")}>
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[10px] font-semibold text-[var(--primary)]">
                    {item.assignee.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate">{item.assignee.name}</span>
                </span>
              </DetailRow>
            ) : null}
            {item.ticket ? (
              <DetailRow label={t("backlog.fromTicket")}>
                <HoverPrefetchLink
                  href={`/tickets/${item.ticket.id}`}
                  className="text-[var(--primary)] hover:underline"
                >
                  {item.ticket.title}
                </HoverPrefetchLink>
              </DetailRow>
            ) : null}
          </DetailCard>
        }
        main={
          <>

      <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5 shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--primary-soft)] text-[var(--primary)]">
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                  {t("backlog.tasksTitle")}
                </h2>
                <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)] tabular-nums">
                  {(item.tasks ?? []).length}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                {t("backlog.tasksHint")}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {myActiveTask ? (
              <HoverPrefetchLink
                href={`/tasks/${myActiveTask.id}`}
                className={buttonVariants({ size: "sm", variant: "secondary" })}
              >
                {t("backlog.openMyTask", { code: myActiveTask.code })}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </HoverPrefetchLink>
            ) : null}
            {canCreateTask ? (
              <Button
                type="button"
                size="sm"
                onClick={openCreateTaskDialog}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t("backlog.createTask")}
              </Button>
            ) : null}
          </div>
        </div>
        {(item.tasks ?? []).length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-[var(--radius-control)] border border-dashed border-[var(--border)] bg-[var(--surface)]/40 px-4 py-8 text-center">
            <p className="text-[13px] text-[var(--muted)]">
              {t("backlog.tasksEmpty")}
            </p>
            {canCreateTask ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={openCreateTaskDialog}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t("backlog.createTask")}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border)]">
            <table className="min-w-full text-left text-[12px]">
              <thead className="bg-[var(--surface)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colCode")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colTitle")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colOwner")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colCreated")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colStart")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colDone")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colEffort")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("tasks.colStatus")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(item.tasks ?? []).map((task) => (
                  <tr
                    key={task.id}
                    className="border-t border-[var(--border)] transition-colors hover:bg-[var(--hover)]"
                  >
                    <td className="px-3 py-2 font-mono">
                      <HoverPrefetchLink
                        href={`/tasks/${task.id}`}
                        className="text-[var(--primary)] hover:underline"
                      >
                        {task.code}
                      </HoverPrefetchLink>
                    </td>
                    <td className="max-w-[16rem] truncate px-3 py-2">
                      <HoverPrefetchLink
                        href={`/tasks/${task.id}`}
                        className="hover:underline"
                      >
                        {visibleTaskTitle(
                          task.title,
                          item.title,
                          t("tasks.entityLabel"),
                        )}
                      </HoverPrefetchLink>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                        <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium">
                          {task.kind}
                        </span>
                        {task.sourceTask ? (
                          <HoverPrefetchLink
                            href={`/tasks/${task.sourceTask.id}`}
                            className="font-mono hover:text-[var(--primary)] hover:underline"
                          >
                            {t("tasks.forTask", { code: task.sourceTask.code })}
                          </HoverPrefetchLink>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {task.owner ? (
                        task.owner.name
                      ) : (
                        <span className="text-[var(--muted)]">
                          {t("common.unassigned")}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{task.createdAt.slice(0, 10)}</td>
                    <td className="px-3 py-2">{task.startDate ?? "—"}</td>
                    <td className="px-3 py-2">{task.endDate ?? "—"}</td>
                    <td className="px-3 py-2">
                      {task.effortMinutes != null
                        ? t("tasks.effortMinutes", {
                            minutes: task.effortMinutes,
                          })
                        : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={task.status} kind="task" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {item.sprint?.state === "CLOSED" ? (
          <p className="text-[12px] text-[var(--muted)]">
            {t("backlog.taskNeedsSprint")}
          </p>
        ) : null}

        <Dialog open={createTaskOpen} onOpenChange={setCreateTaskOpen}>
          <DialogContent className="w-[min(42rem,calc(100vw-2rem))] p-0">
            <form onSubmit={onCreateTask} className="flex max-h-[85vh] flex-col">
              <div className="border-b border-[var(--border)] px-5 py-4">
                <DialogTitle>{t("backlog.createTask")}</DialogTitle>
                <DialogDescription>
                  {t("backlog.createTaskHint")}
                </DialogDescription>
              </div>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {taskDrafts.map((draft, idx) => (
                  <div
                    key={draft.key}
                    className={
                      taskDrafts.length > 1
                        ? "space-y-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)]/30 p-3.5"
                        : "space-y-4"
                    }
                  >
                    {taskDrafts.length > 1 ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[var(--ink)]">
                          {t("backlog.taskRowLabel", { index: idx + 1 })}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px] text-[var(--muted)] hover:text-[var(--danger)]"
                          onClick={() => removeTaskDraft(draft.key)}
                        >
                          {t("backlog.removeTaskRow")}
                        </Button>
                      </div>
                    ) : null}
                    <div className="space-y-1.5">
                      <Label htmlFor={`task-title-${draft.key}`}>
                        {t("tasks.colTitle")}
                      </Label>
                      <Input
                        id={`task-title-${draft.key}`}
                        value={draft.title}
                        onChange={(e) =>
                          updateTaskDraft(draft.key, { title: e.target.value })
                        }
                        maxLength={160}
                        placeholder={
                          defaultTaskTitle(taskKindForRole(userRole), userRole) ||
                          t("backlog.taskTitlePlaceholder")
                        }
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor={`task-assignee-${draft.key}`}>
                          {t("backlog.taskAssignee")}
                        </Label>
                        <Select
                          value={draft.ownerId}
                          onValueChange={(value) =>
                            updateTaskDraft(draft.key, { ownerId: value })
                          }
                        >
                          <SelectTrigger id={`task-assignee-${draft.key}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE}>
                              {t("backlog.taskUnassigned")}
                            </SelectItem>
                            <SelectItem value={userId}>
                              {t("backlog.taskAssignMe")}
                            </SelectItem>
                            {users
                              .filter((u) => u.id !== userId)
                              .map((u) => (
                                <SelectItem key={u.id} value={u.id}>
                                  {u.name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`task-status-${draft.key}`}>
                          {t("backlog.taskStartStatus")}
                        </Label>
                        <Select
                          value={draft.status}
                          onValueChange={(value) =>
                            updateTaskDraft(draft.key, {
                              status: value as TaskStatus,
                            })
                          }
                        >
                          <SelectTrigger id={`task-status-${draft.key}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TASK_STATUS_VALUES.filter(
                              (status) =>
                                status !== "DONE" && status !== "FAILED_QA",
                            ).map((status) => (
                              <SelectItem key={status} value={status}>
                                {taskStatusLabel(status, t)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`task-details-${draft.key}`}>
                        {t("tasks.colDetails")}
                      </Label>
                      <Textarea
                        id={`task-details-${draft.key}`}
                        value={draft.description}
                        onChange={(e) =>
                          updateTaskDraft(draft.key, {
                            description: e.target.value,
                          })
                        }
                        rows={taskDrafts.length > 1 ? 2 : 4}
                      />
                    </div>
                  </div>
                ))}

                {taskDrafts.length === 1 ? (
                  <MediaUrlsField
                    urls={taskLinks}
                    onChange={setTaskLinks}
                    label={t("tasks.colLinks")}
                    showPolicyHints={false}
                  />
                ) : null}

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addTaskDraft}
                  disabled={taskDrafts.length >= 20}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("backlog.addAnotherTask")}
                </Button>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)]/50 px-5 py-3">
                <DialogClose asChild>
                  <Button type="button" variant="secondary" disabled={pending}>
                    {t("common.cancel")}
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={pending}>
                  {pending
                    ? t("common.saving")
                    : taskDrafts.length > 1
                      ? t("backlog.createTasksSubmit", {
                          count: taskDrafts.length,
                        })
                      : t("backlog.createTask")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </section>

      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <FileText
            className="h-4 w-4 text-[var(--primary)]"
            aria-hidden="true"
          />
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("backlog.requirementTitle")}
          </h2>
        </div>
        {(canPbi || canBug) && !editingRequirement ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setEditingRequirement(true)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {t("common.edit")}
          </Button>
        ) : null}
      </div>

      {canPbi && editingRequirement ? (
        <form onSubmit={onSavePbi} className={formCardClassName()}>
          <FormCardHeader
            icon={<FileText className="h-3.5 w-3.5" />}
            title={t("backlog.requirementTitle")}
            description={t("backlog.pbiEditHint")}
          />
          <FormCardBody>
            <div className="space-y-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.pbiSectionOverview")}
              </h3>
              <div className="space-y-1.5">
                <Label htmlFor="title" required>
                  {t("backlog.fieldTitle")}
                </Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  maxLength={160}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">
                  {t("backlog.fieldDescription")}
                </Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-[var(--border)] pt-5">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.pbiSectionSpec")}
              </h3>
              <div className="space-y-1.5">
                <Label htmlFor="userStory">{t("tickets.userStory")}</Label>
                <Textarea
                  id="userStory"
                  value={userStory}
                  onChange={(e) => setUserStory(e.target.value)}
                  rows={4}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="functionalRequirements">
                  {t("tickets.functionalRequirements")}
                </Label>
                <Textarea
                  id="functionalRequirements"
                  value={functionalRequirements}
                  onChange={(e) => setFunctionalRequirements(e.target.value)}
                  rows={5}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acceptanceCriteria">
                  {t("backlog.acceptanceCriteria")}
                </Label>
                <Textarea
                  id="acceptanceCriteria"
                  value={acceptanceCriteria}
                  onChange={(e) => setAcceptanceCriteria(e.target.value)}
                  placeholder={t("backlog.acceptanceCriteriaPlaceholder")}
                  rows={4}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="nonFunctionalRequirements">
                    {t("backlog.nonFunctionalRequirements")}
                  </Label>
                  <Textarea
                    id="nonFunctionalRequirements"
                    value={nonFunctionalRequirements}
                    onChange={(e) =>
                      setNonFunctionalRequirements(e.target.value)
                    }
                    placeholder={t(
                      "backlog.nonFunctionalRequirementsPlaceholder",
                    )}
                    rows={3}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="outOfScope">{t("backlog.outOfScope")}</Label>
                  <Textarea
                    id="outOfScope"
                    value={outOfScope}
                    onChange={(e) => setOutOfScope(e.target.value)}
                    placeholder={t("backlog.outOfScopePlaceholder")}
                    rows={3}
                  />
                </div>
              </div>
              <MediaUrlsField
                urls={mediaUrls}
                onChange={setMediaUrls}
                label={t("backlog.designLinks")}
                showPolicyHints={false}
              />
            </div>

            <div className="space-y-4 border-t border-[var(--border)] pt-5">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.pbiSectionEstimate")}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>{t("issues.colScope")}</Label>
                  <Select
                    value={pbiScope || NONE}
                    onValueChange={(value) =>
                      setPbiScope(
                        value === NONE ? "" : (value as AppIssueScope),
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("backlog.noScope")} />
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
                  <Label htmlFor="backlogStoryPoints">
                    {t("tickets.storyPoints")}
                  </Label>
                  <Input
                    id="backlogStoryPoints"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={55}
                    step={1}
                    list="backlogStoryPointSuggestions"
                    value={storyPoints}
                    onChange={(e) => setStoryPoints(e.target.value)}
                    placeholder="1–55"
                  />
                  <datalist id="backlogStoryPointSuggestions">
                    {STORY_POINT_VALUES.map((value) => (
                      <option key={value} value={value} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="effort">{t("tickets.effortEstimate")}</Label>
                  <Input
                    id="effort"
                    type="number"
                    min={1}
                    max={10080}
                    step={1}
                    value={effortEstimateMinutes}
                    onChange={(e) => setEffortEstimateMinutes(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("tickets.severity")}</Label>
                  <Select
                    value={severity || NONE}
                    onValueChange={(value) =>
                      setSeverity(value === NONE ? "" : value)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("issues.severityUnset")} />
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
                {canEpic ? (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>{t("backlog.epic")}</Label>
                    <Select
                      value={epicId || NONE}
                      onValueChange={(value) =>
                        setEpicId(value === NONE ? "" : value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("backlog.noEpic")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>
                          {t("backlog.noEpic")}
                        </SelectItem>
                        {epics.map((epic) => (
                          <SelectItem key={epic.id} value={epic.id}>
                            {epic.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
              </div>
            </div>
          </FormCardBody>
          <FormCardFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setEditingRequirement(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("backlog.savePbi")}
            </Button>
          </FormCardFooter>
        </form>
      ) : item.kind === "PBI" ? (
        <section className="space-y-4">
          <div className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5 shadow-[var(--shadow-xs)]">
            <div className="space-y-1">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.fieldTitle")}
              </h3>
              <p className="text-[14px] font-medium text-[var(--ink)]">
                {item.title}
              </p>
            </div>
            <div className="space-y-1 border-t border-[var(--border)] pt-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.fieldDescription")}
              </h3>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                {item.description || t("backlog.noDescription")}
              </p>
            </div>
            {item.userStory ? (
              <div className="space-y-1 border-t border-[var(--border)] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t("tickets.userStory")}
                </h3>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                  {item.userStory}
                </p>
              </div>
            ) : null}
            {item.functionalRequirements ? (
              <div className="space-y-1 border-t border-[var(--border)] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t("tickets.functionalRequirements")}
                </h3>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                  {item.functionalRequirements}
                </p>
              </div>
            ) : null}
            {item.acceptanceCriteria ? (
              <div className="space-y-1 border-t border-[var(--border)] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t("backlog.acceptanceCriteria")}
                </h3>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                  {item.acceptanceCriteria}
                </p>
              </div>
            ) : null}
            {item.nonFunctionalRequirements || item.outOfScope ? (
              <div className="grid gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
                {item.nonFunctionalRequirements ? (
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                      {t("backlog.nonFunctionalRequirements")}
                    </h3>
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                      {item.nonFunctionalRequirements}
                    </p>
                  </div>
                ) : null}
                {item.outOfScope ? (
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                      {t("backlog.outOfScope")}
                    </h3>
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                      {item.outOfScope}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
            {item.mediaUrls.length > 0 ? (
              <div className="space-y-1.5 border-t border-[var(--border)] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t("backlog.designLinks")}
                </h3>
                <ul className="space-y-1 text-[13px]">
                  {item.mediaUrls.map((url) => (
                    <li key={url}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all text-[var(--primary)] hover:underline"
                      >
                        {url}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <dl className="grid gap-3 border-t border-[var(--border)] pt-4 text-[12px] text-[var(--muted)] sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <dt>{t("issues.colScope")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.scope
                    ? (localizedIssueScopes(t).find(
                        (o) => o.value === item.scope,
                      )?.label ?? item.scope)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>{t("tickets.storyPoints")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.storyPoints ?? "—"}
                </dd>
              </div>
              <div>
                <dt>{t("tickets.effortEstimate")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.effortEstimate != null
                    ? t("tickets.effortMinutes", {
                        minutes: item.effortEstimate,
                      })
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>{t("tickets.severity")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.severity ? (
                    <SeverityBadge severity={item.severity} />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt>{t("backlog.epic")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.epic?.title ?? "—"}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      ) : null}

      {canBug && editingRequirement ? (
        <form onSubmit={onSaveBug} className={formCardClassName()}>
          <FormCardHeader
            icon={<FileText className="h-3.5 w-3.5" />}
            title={t("backlog.requirementTitle")}
            description={t("backlog.bugEditHint")}
          />
          <FormCardBody>
            <div className="space-y-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.pbiSectionOverview")}
              </h3>
              <div className="space-y-1.5">
                <Label htmlFor="bug-title" required>
                  {t("backlog.fieldTitle")}
                </Label>
                <Input
                  id="bug-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bug-desc">
                  {t("backlog.fieldDescription")}
                </Label>
                <Textarea
                  id="bug-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-[var(--border)] pt-5">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.bugSectionRepro")}
              </h3>
              <div className="space-y-1.5">
                <Label htmlFor="repro">{t("tickets.reproductionSteps")}</Label>
                <Textarea
                  id="repro"
                  value={reproductionSteps}
                  onChange={(e) => setReproductionSteps(e.target.value)}
                  rows={4}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="expected">
                    {t("tickets.expectedResult")}
                  </Label>
                  <Textarea
                    id="expected"
                    value={expectedResult}
                    onChange={(e) => setExpectedResult(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="actual">{t("tickets.actualResult")}</Label>
                  <Textarea
                    id="actual"
                    value={actualResult}
                    onChange={(e) => setActualResult(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="findings">{t("tickets.findings")}</Label>
                <Textarea
                  id="findings"
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  rows={3}
                />
              </div>
              <MediaUrlsField urls={mediaUrls} onChange={setMediaUrls} />
            </div>

            <div className="space-y-4 border-t border-[var(--border)] pt-5">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.bugSectionStatus")}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("issues.colScope")}</Label>
                  <Select
                    value={scope}
                    onValueChange={(value) => setScope(value as typeof scope)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {localizedIssueScopes(t).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("tickets.severity")}</Label>
                  <Select
                    value={severity || NONE}
                    onValueChange={(value) =>
                      setSeverity(value === NONE ? "" : value)
                    }
                  >
                    <SelectTrigger>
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
                  <Label>{t("backlog.bugStatus")}</Label>
                  <Select
                    value={bugStatus}
                    onValueChange={(v) => setBugStatus(v as AppIssueStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUE_STATUS_VALUES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {statusLabel(s, t)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {canAssign && users.length > 0 ? (
                  <div className="space-y-1.5">
                    <Label>{t("backlog.bugAssignee")}</Label>
                    <Select
                      value={bugAssigneeId || NONE}
                      onValueChange={(v) =>
                        setBugAssigneeId(v === NONE ? "" : v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>—</SelectItem>
                        {users.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
              </div>
            </div>
          </FormCardBody>
          <FormCardFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setEditingRequirement(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("backlog.saveBug")}
            </Button>
          </FormCardFooter>
        </form>
      ) : item.kind === "BUG" ? (
        <section className="space-y-4">
          <div className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5 shadow-[var(--shadow-xs)]">
            <div className="space-y-1">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.fieldTitle")}
              </h3>
              <p className="text-[14px] font-medium text-[var(--ink)]">
                {item.title}
              </p>
            </div>
            <div className="space-y-1 border-t border-[var(--border)] pt-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.fieldDescription")}
              </h3>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                {item.description || t("backlog.noDescription")}
              </p>
            </div>
            {item.reproductionSteps ? (
              <div className="space-y-1 border-t border-[var(--border)] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t("tickets.reproductionSteps")}
                </h3>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                  {item.reproductionSteps}
                </p>
              </div>
            ) : null}
            {item.expectedResult || item.actualResult ? (
              <div className="grid gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
                {item.expectedResult ? (
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                      {t("tickets.expectedResult")}
                    </h3>
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                      {item.expectedResult}
                    </p>
                  </div>
                ) : null}
                {item.actualResult ? (
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                      {t("tickets.actualResult")}
                    </h3>
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                      {item.actualResult}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
            {item.findings ? (
              <div className="space-y-1 border-t border-[var(--border)] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t("tickets.findings")}
                </h3>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                  {item.findings}
                </p>
              </div>
            ) : null}
            {item.mediaUrls.length > 0 ? (
              <div className="space-y-1.5 border-t border-[var(--border)] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t("backlog.designLinks")}
                </h3>
                <ul className="space-y-1 text-[13px]">
                  {item.mediaUrls.map((url) => (
                    <li key={url}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all text-[var(--primary)] hover:underline"
                      >
                        {url}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <dl className="grid gap-3 border-t border-[var(--border)] pt-4 text-[12px] text-[var(--muted)] sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <dt>{t("issues.colScope")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.scope
                    ? (localizedIssueScopes(t).find(
                        (o) => o.value === item.scope,
                      )?.label ?? item.scope)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>{t("tickets.severity")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.severity ? (
                    <SeverityBadge severity={item.severity} />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt>{t("backlog.bugStatus")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  <StatusBadge status={item.status} kind="issue" />
                </dd>
              </div>
              <div>
                <dt>{t("backlog.bugAssignee")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.assignee?.name ?? "—"}
                </dd>
              </div>
              <div>
                <dt>{t("backlog.epic")}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {item.epic?.title ?? "—"}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      ) : null}

      {item.kind === "PBI" ? (
        <section className="space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div className="flex items-center gap-2">
              <Link2
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("requirements.linkedSectionTitle")}
              </h2>
            </div>
            <HoverPrefetchLink
              href={`/projects/${item.project.id}/requirements`}
              className="text-[12px] font-medium text-[var(--primary)] hover:underline"
            >
              {t("requirements.manageInPage")}
            </HoverPrefetchLink>
          </div>
          {linkedRequirements.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">
              {t("requirements.emptyFirst")}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
              {linkedRequirements.map((fr) => (
                <li
                  key={fr.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <span className="mr-2 font-mono text-[12px] font-medium text-[var(--primary)]">
                      {fr.funcReqId}
                    </span>
                    <span className="font-medium text-[var(--ink)]">
                      {fr.title}
                    </span>
                    {fr.pageModule ? (
                      <span className="ml-2 text-[12px] text-[var(--muted)]">
                        · {fr.pageModule}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-[11px] text-[var(--muted)]">
                    {fr.workItemType}
                    {fr.affectedAudience
                      ? ` · ${t(`tickets.affectedAudience.${fr.affectedAudience}_label`)}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {chatSlot}

      <section className="space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
          <History
            className="h-4 w-4 text-[var(--primary)]"
            aria-hidden="true"
          />
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("backlog.auditTitle")}
          </h2>
        </div>
        {item.activity.length === 0 ? (
          <p className="mt-1 text-[13px] text-[var(--muted)]">
            {t("backlog.auditEmpty")}
          </p>
        ) : (
          <ol className="mt-2 space-y-2">
            {item.activity.map((row) => (
              <li
                key={row.id}
                className="border-b border-[var(--border)] pb-2 text-[13px] last:border-b-0"
              >
                <p className="text-[var(--ink)]">{row.summary}</p>
                <p className="text-[12px] text-[var(--muted)]">
                  {row.actor.name} ·{" "}
                  {formatDistanceToNow(new Date(row.createdAt), {
                    addSuffix: true,
                    locale: dateLocale,
                  })}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
          </>
        }
      />
    </div>
  );
}
