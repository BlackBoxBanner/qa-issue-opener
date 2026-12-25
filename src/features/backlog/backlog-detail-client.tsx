"use client";

import { FormEvent, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, FileText, History, Link2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { toast } from "sonner";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { PlanningBadge } from "@/components/planning-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusBadge } from "@/components/status-badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import {
  DetailCard,
  DetailLayout,
  DetailRow,
} from "@/components/ui/detail-layout";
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
import { backlogPlanningState } from "@/lib/backlog-progress";
import type { TicketUserOption } from "@/lib/services/ticket-users";
import {
  canAssignBug,
  canChangeBacklogStatus,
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
    taskStatuses: (item.tasks ?? []).map((task) => task.status),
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
    canCreateBacklogTask(userRole) && item.sprint?.state === "ACTIVE";
  const myActiveTask = (item.tasks ?? []).find(
    (task) =>
      task.owner?.id === userId &&
      task.status !== "DONE" &&
      task.status !== "CANCELLED",
  );
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDetails, setTaskDetails] = useState(
    item.description || item.title,
  );
  const [taskLinks, setTaskLinks] = useState<string[]>([""]);
  const [taskStatus, setTaskStatus] = useState<TaskStatus>(
    defaultTaskStatus(taskKindForRole(userRole)),
  );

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
    await patch(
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
  }

  async function onSaveBug(e: FormEvent) {
    e.preventDefault();
    await patch(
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
  }

  async function onCreateTask(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await fetch(`/api/backlog-items/${item.id}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: taskTitle.trim() || undefined,
        description: taskDetails.trim() || undefined,
        relatedLinks: cleanMediaUrls(taskLinks),
        status: taskStatus,
      }),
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
    toast.success(t("toasts.taskPulled"));
    const taskId =
      typeof data.task === "object" && data.task !== null
        ? (data.task as { id?: string }).id
        : undefined;
    if (taskId) router.push(`/tasks/${taskId}`);
    else router.refresh();
  }

  const listHref = `/projects/${item.project.id}/backlog`;

  return (
    <div className="space-y-5">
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
            <span className="text-[12px] text-[var(--muted)]">
              {item.kind === "PBI"
                ? t("backlog.filterPbi")
                : t("backlog.filterBug")}
            </span>
            <PlanningBadge state={planning} />
            <StatusBadge status={item.status} kind="issue" />
            {item.sprint ? (
              <HoverPrefetchLink
                href={`/sprints/${item.sprint.id}`}
                className="text-[12px] text-[var(--muted)] hover:underline"
              >
                {item.sprint.name}
              </HoverPrefetchLink>
            ) : null}
            {item.sprintCompleted ? (
              <HoverPrefetchLink
                href={`/sprints/${item.sprintCompleted.id}`}
                className="text-[12px] text-[var(--muted)] hover:underline"
              >
                {t("backlog.sprintCompletedLabel")}: {item.sprintCompleted.name}
              </HoverPrefetchLink>
            ) : null}
            {item.release ? (
              <HoverPrefetchLink
                href={`/releases/${item.release.id}`}
                className="text-[12px] text-[var(--primary)] hover:underline"
              >
                {t("backlog.releaseLabel")}: {item.release.name}
              </HoverPrefetchLink>
            ) : null}
            {item.severity ? <SeverityBadge severity={item.severity} /> : null}
            {item.epic ? (
              <span className="text-[12px] text-[var(--muted)]">
                {item.epic.title}
              </span>
            ) : null}
          </span>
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

      <section className="space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
          <ClipboardList
            className="h-4 w-4 text-[var(--primary)]"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              {t("backlog.tasksTitle")}
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--muted)]">
              {t("backlog.tasksHint")}
            </p>
          </div>
        </div>
        {(item.tasks ?? []).length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">
            {t("backlog.tasksEmpty")}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)]">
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
                  <tr key={task.id} className="border-t border-[var(--border)]">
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

        {canCreateTask && !myActiveTask ? (
          <form onSubmit={onCreateTask} className={formCardClassName("max-w-3xl")}>
            <FormCardHeader
              icon={<ClipboardList className="h-3.5 w-3.5" />}
              title={t("backlog.createTask")}
              description={t("backlog.createTaskHint")}
            />
            <FormCardBody className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="task-title">{t("tasks.colTitle")}</Label>
                <Input
                  id="task-title"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  maxLength={160}
                  placeholder={
                    defaultTaskTitle(taskKindForRole(userRole), userRole) ||
                    t("backlog.taskTitlePlaceholder")
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-details">{t("tasks.colDetails")}</Label>
                <Textarea
                  id="task-details"
                  value={taskDetails}
                  onChange={(e) => setTaskDetails(e.target.value)}
                  rows={5}
                />
              </div>
              <MediaUrlsField
                urls={taskLinks}
                onChange={setTaskLinks}
                label={t("tasks.colLinks")}
                showPolicyHints={false}
              />
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="task-status">
                  {t("backlog.taskStartStatus")}
                </Label>
                <Select
                  value={taskStatus}
                  onValueChange={(value) => setTaskStatus(value as TaskStatus)}
                >
                  <SelectTrigger id="task-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_STATUS_VALUES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {taskStatusLabel(status, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FormCardBody>
            <FormCardFooter>
              <Button type="submit" disabled={pending}>
                {pending ? t("common.saving") : t("backlog.createTask")}
              </Button>
            </FormCardFooter>
          </form>
        ) : null}

        {myActiveTask ? (
          <p className="text-[13px]">
            <HoverPrefetchLink
              href={`/tasks/${myActiveTask.id}`}
              className="text-[var(--primary)] hover:underline"
            >
              {t("backlog.openMyTask", { code: myActiveTask.code })}
            </HoverPrefetchLink>
          </p>
        ) : null}

        {!item.sprint || item.sprint.state !== "ACTIVE" ? (
          <p className="text-[12px] text-[var(--muted)]">
            {t("backlog.taskNeedsSprint")}
          </p>
        ) : null}
      </section>

      <div className="flex items-center gap-2 pt-1">
        <FileText className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
        <h2 className="text-[13px] font-semibold text-[var(--ink)]">
          {t("backlog.requirementTitle")}
        </h2>
      </div>

      {canPbi ? (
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
                  <Label>{t("tickets.storyPoints")}</Label>
                  <Select
                    value={storyPoints || NONE}
                    onValueChange={(value) =>
                      setStoryPoints(value === NONE ? "" : value)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("tickets.noStoryPoints")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>
                        {t("tickets.noStoryPoints")}
                      </SelectItem>
                      {STORY_POINT_VALUES.map((value) => (
                        <SelectItem key={value} value={String(value)}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("backlog.savePbi")}
            </Button>
          </FormCardFooter>
        </form>
      ) : item.kind === "PBI" ? (
        <section className="max-w-3xl space-y-4">
          <div className="space-y-1 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              {t("backlog.fieldDescription")}
            </h3>
            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
              {item.description || t("backlog.noDescription")}
            </p>
          </div>
          {item.userStory ? (
            <div className="space-y-1 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("tickets.userStory")}
              </h3>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
                {item.userStory}
              </p>
            </div>
          ) : null}
          {item.functionalRequirements ? (
            <div className="space-y-1 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("tickets.functionalRequirements")}
              </h3>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
                {item.functionalRequirements}
              </p>
            </div>
          ) : null}
          {item.acceptanceCriteria ? (
            <div className="space-y-1 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("backlog.acceptanceCriteria")}
              </h3>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
                {item.acceptanceCriteria}
              </p>
            </div>
          ) : null}
          {item.nonFunctionalRequirements || item.outOfScope ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {item.nonFunctionalRequirements ? (
                <div className="space-y-1 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("backlog.nonFunctionalRequirements")}
                  </h3>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
                    {item.nonFunctionalRequirements}
                  </p>
                </div>
              ) : null}
              {item.outOfScope ? (
                <div className="space-y-1 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("backlog.outOfScope")}
                  </h3>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
                    {item.outOfScope}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
          {item.mediaUrls.length > 0 ? (
            <div className="space-y-1.5 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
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
          <dl className="grid gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 text-[12px] text-[var(--muted)] sm:grid-cols-3">
            <div>
              <dt>{t("issues.colScope")}</dt>
              <dd className="mt-0.5 font-medium text-[var(--ink)]">
                {item.scope
                  ? (localizedIssueScopes(t).find((o) => o.value === item.scope)
                      ?.label ?? item.scope)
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
                  ? t("tickets.effortMinutes", { minutes: item.effortEstimate })
                  : "—"}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      {canBug ? (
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
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("backlog.saveBug")}
            </Button>
          </FormCardFooter>
        </form>
      ) : item.kind === "BUG" ? (
        <section className="max-w-3xl space-y-3 text-[13px]">
          <p className="whitespace-pre-wrap">{item.description}</p>
          {item.reproductionSteps ? (
            <div>
              <h2 className="font-semibold">
                {t("tickets.reproductionSteps")}
              </h2>
              <p className="mt-1 whitespace-pre-wrap">
                {item.reproductionSteps}
              </p>
            </div>
          ) : null}
          {item.findings ? (
            <div>
              <h2 className="font-semibold">{t("tickets.findings")}</h2>
              <p className="mt-1 whitespace-pre-wrap">{item.findings}</p>
            </div>
          ) : null}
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
