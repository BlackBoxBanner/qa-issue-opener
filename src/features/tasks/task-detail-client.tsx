"use client";

import { FormEvent, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { UserMinus, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusBadge } from "@/components/status-badge";
import { TestCaseSearchSelect } from "@/components/test-case-search-select";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TicketUserOption } from "@/lib/services/ticket-users";
import { useT } from "@/i18n/locale-provider";
import { mapApiError } from "@/i18n/labels";
import {
  canCreateUnassignedQaTask,
  canSendBackToBugOwner,
  defaultTaskDetails,
  visibleTaskTitle,
} from "@/lib/create-task";
import {
  canAssignTask,
  canClaimTask,
  canDeleteTask,
  canManageTestCases,
  canPullBacklogItem,
  canReleaseTask,
  canTestTask,
  canUpdateTask,
} from "@/lib/permissions";
import type { AppRole } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { TaskDetail, TaskLinkedTestCase } from "./task-types";
import { TaskGivenInfo } from "./task-given-info";

const NONE = "__none__";

export function TaskDetailClient({
  task,
  users = [],
  userId,
  userRole,
  chatSlot,
}: {
  task: TaskDetail;
  users?: TicketUserOption[];
  userId: string;
  userRole: AppRole;
  chatSlot?: ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [linking, setLinking] = useState(false);
  const [devEffortMinutes, setDevEffortMinutes] = useState(
    task.effortMinutes != null ? String(task.effortMinutes) : "30",
  );
  const [qaEffortMinutes, setQaEffortMinutes] = useState(
    task.effortMinutes != null ? String(task.effortMinutes) : "30",
  );
  const [qaNote, setQaNote] = useState("");
  const [qaFailConfirmOpen, setQaFailConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(task.title ?? "");
  const [details, setDetails] = useState(task.description ?? "");
  const [relatedLinks, setRelatedLinks] = useState(
    (task.relatedLinks ?? []).join("\n"),
  );

  const canResult = canTestTask(userRole);
  const canPull = canPullBacklogItem(userRole);
  const canEdit = canUpdateTask(userRole, task.ownerId, userId);
  const canDelete = canDeleteTask(userRole, task.ownerId, userId);
  const canClaim = canClaimTask(userRole, task.kind, task.ownerId);
  const canRelease = canReleaseTask(userRole, task.ownerId, userId);
  const canAssign = canAssignTask(userRole, task.ownerId, userId);
  const canLinkCases = canManageTestCases(userRole);
  const isPbiHandoff = canCreateUnassignedQaTask(task.backlogItem.kind);
  const isBugBackToOwner = canSendBackToBugOwner({
    backlogItemKind: task.backlogItem.kind,
    createdByRole: task.backlogItem.createdBy?.role,
    createdById: task.backlogItem.createdById ?? task.backlogItem.createdBy?.id,
  });
  const missingQaTestCases =
    task.kind === "QA" && task.testCases.length === 0;
  const showComplete =
    canEdit &&
    task.kind !== "QA" &&
    (task.status === "IN_PROGRESS" || task.status === "TODO");
  const defaultCopiedDetails = defaultTaskDetails({
    ...task.backlogItem,
    description: task.backlogItem.description ?? "",
  }).trim();
  const hasCustomDetails =
    task.description.trim().length > 0 &&
    task.description.trim() !== defaultCopiedDetails;
  const hasLinks = (task.relatedLinks ?? []).length > 0;
  const showResult =
    canResult &&
    (task.status === "IN_QA" ||
      (task.kind === "QA" && task.status === "IN_PROGRESS"));
  const showRePull =
    (canPull || task.ownerId === userId) && task.status === "FAILED_QA";

  async function postJson(
    url: string,
    body: unknown,
    successKey: string,
    fallback: string,
  ) {
    setPending(true);
    setError(null);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      setError(
        mapApiError(typeof data.error === "string" ? data.error : fallback, t),
      );
      return false;
    }
    toast.success(t(successKey));
    router.refresh();
    return true;
  }

  async function onSaveFields(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const links = relatedLinks
      .split("\n")
      .map((value) => value.trim())
      .filter(Boolean);
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: details,
        relatedLinks: links,
      }),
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
      return;
    }
    toast.success(t("toasts.taskUpdated"));
    setIsEditing(false);
    router.refresh();
  }

  function onToggleEdit() {
    if (isEditing) {
      setTitle(task.title ?? "");
      setDetails(task.description ?? "");
      setRelatedLinks((task.relatedLinks ?? []).join("\n"));
      setError(null);
      setIsEditing(false);
    } else {
      setIsEditing(true);
    }
  }

  async function onDeleteTask() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    setDeleteConfirmOpen(false);
    if (!res.ok) {
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.failedToDeleteTask"),
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.taskDeleted"));
    router.push(`/backlog/${task.backlogItem.id}`);
    router.refresh();
  }

  async function onComplete(e: FormEvent) {
    e.preventDefault();
    const minutes = Number(devEffortMinutes);
    if (!Number.isInteger(minutes) || minutes <= 0) {
      setError(t("errors.qaEffortRequired"));
      return;
    }
    if (isPbiHandoff || isBugBackToOwner) {
      const ok = await postJson(
        `/api/tasks/${task.id}/send-to-qa`,
        { effortMinutes: minutes },
        isBugBackToOwner
          ? "toasts.taskSentToBugOwner"
          : "toasts.qaTaskCreatedUnassigned",
        t("errors.failedToCompleteTask"),
      );
      if (ok) router.refresh();
      return;
    }
    await postJson(
      `/api/tasks/${task.id}/complete`,
      { effortMinutes: minutes },
      "toasts.taskHandedToQa",
      t("errors.failedToCompleteTask"),
    );
  }

  async function onClaim() {
    await postJson(
      `/api/tasks/${task.id}/claim`,
      {},
      "toasts.taskClaimed",
      t("errors.updateFailed"),
    );
  }

  async function onRelease() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerId: null }),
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
      return;
    }
    toast.success(t("toasts.taskReleased"));
    router.refresh();
  }

  async function onAssign(nextOwnerId: string) {
    if (nextOwnerId === (task.ownerId ?? NONE)) return;
    if (nextOwnerId === NONE) {
      await onRelease();
      return;
    }
    setPending(true);
    setError(null);
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerId: nextOwnerId }),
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
      return;
    }
    toast.success(t("toasts.taskAssigned"));
    router.refresh();
  }

  async function onQaResult(result: "pass" | "fail") {
    const minutes = Number(qaEffortMinutes);
    if (!Number.isInteger(minutes) || minutes <= 0) {
      setError(t("errors.qaEffortRequired"));
      return;
    }
    if (missingQaTestCases) {
      setError(t("tasks.qaTestCaseRequired"));
      return;
    }
    if (result === "fail" && !qaNote.trim()) {
      setError(t("tasks.qaFailNoteRequired"));
      return;
    }
    setQaFailConfirmOpen(false);
    if (result === "fail" && task.kind === "QA") {
      await postJson(
        `/api/tasks/${task.id}/resend-to-dev`,
        {
          qaEffortMinutes: minutes,
          note: qaNote.trim(),
        },
        "toasts.taskResentToDev",
        t("errors.failedToRecordQa"),
      );
      return;
    }
    await postJson(
      `/api/tasks/${task.id}/qa-result`,
      {
        result,
        qaEffortMinutes: minutes,
        note: qaNote.trim() || undefined,
      },
      result === "pass" ? "toasts.taskQaPassed" : "toasts.taskQaFailed",
      t("errors.failedToRecordQa"),
    );
  }

  async function onRePull() {
    await postJson(
      `/api/backlog-items/${task.backlogItemId}/tasks`,
      {},
      "toasts.taskReopened",
      t("errors.failedToCreateTask"),
    );
  }

  async function linkExistingTestCase(
    testCase: TaskLinkedTestCase | { id: string },
  ) {
    if (linking) return;
    setLinking(true);
    const res = await fetch(`/api/test-cases/${testCase.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: task.id,
        backlogItemId: task.backlogItemId,
      }),
    });
    setLinking(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : "Could not link test case",
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.testCaseLinked"));
    router.refresh();
  }

  async function unlinkTestCase(testCase: TaskLinkedTestCase) {
    if (linking) return;
    setLinking(true);
    const res = await fetch(`/api/test-cases/${testCase.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: null,
        backlogItemId: null,
      }),
    });
    setLinking(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : "Could not unlink test case",
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.testCaseUnlinked"));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          {
            href: `/backlog/${task.backlogItem.id}`,
            label: task.backlogItem.code,
          },
          { label: task.code || t("tasks.entityLabel") },
        ]}
      />

      <PageHeader
        eyebrow={`${t("tasks.entityLabel")} · ${task.code}`}
        title={visibleTaskTitle(
          task.title,
          task.backlogItem.title,
          t("tasks.entityLabel"),
        )}
        actions={
          canEdit || canDelete ? (
            <div className="flex flex-wrap items-center gap-2">
              {canEdit ? (
                <Button
                  type="button"
                  size="sm"
                  variant={isEditing ? "secondary" : "outline"}
                  disabled={pending}
                  onClick={onToggleEdit}
                >
                  {isEditing ? t("common.cancel") : t("tasks.editTask")}
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-[var(--danger)] hover:text-[var(--danger)]"
                  disabled={pending}
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  {t("tasks.deleteTask")}
                </Button>
              ) : null}
            </div>
          ) : null
        }
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        title={t("tasks.deleteConfirmTitle")}
        description={t("tasks.deleteConfirmBody", {
          code: task.code || t("tasks.entityLabel"),
        })}
        confirmLabel={t("tasks.deleteTask")}
        cancelLabel={t("common.cancel")}
        danger
        pending={pending}
        onOpenChange={setDeleteConfirmOpen}
        onConfirm={() => void onDeleteTask()}
      />

      <p className="text-[13px] text-[var(--muted)]">
        {t("tasks.parentBanner")}{" "}
        <HoverPrefetchLink
          href={`/backlog/${task.backlogItem.id}`}
          className="font-medium text-[var(--ink)] hover:underline"
        >
          {task.backlogItem.code} {task.backlogItem.title}
        </HoverPrefetchLink>
      </p>

      <DetailLayout
        sidebar={
          <DetailCard title={t("common.details")}>
            <DetailRow label={t("tasks.colStatus")}>
              <StatusBadge status={task.status} kind="task" />
            </DetailRow>
            <DetailRow label={t("tasks.colCode")}>
              <span className="font-mono text-[12px]">{task.code}</span>
            </DetailRow>
            <DetailRow label={t("tasks.fieldBacklog")}>
              <HoverPrefetchLink
                href={`/backlog/${task.backlogItem.id}`}
                className="font-mono text-[12px] font-medium text-[var(--primary)] hover:underline"
              >
                {task.backlogItem.code}
              </HoverPrefetchLink>
            </DetailRow>
            {task.backlogItem.severity ? (
              <DetailRow label={t("tickets.severity")}>
                <SeverityBadge severity={task.backlogItem.severity} />
              </DetailRow>
            ) : null}
            <DetailRow label={t("tasks.filterSprint")}>
              {task.sprint ? (
                <HoverPrefetchLink
                  href={`/sprints/${task.sprint.id}`}
                  className="hover:text-[var(--primary)] hover:underline"
                >
                  {task.sprint.name}
                </HoverPrefetchLink>
              ) : (
                <span className="text-[var(--muted)]">
                  {t("tasks.noSprint")}
                </span>
              )}
            </DetailRow>
            <DetailRow label={t("releases.fieldRelease")}>
              {task.release ? (
                <HoverPrefetchLink
                  href={`/releases/${task.release.id}`}
                  className="text-[var(--primary)] hover:underline"
                >
                  {task.release.name}
                  {task.release.releaseDate
                    ? ` · ${task.release.releaseDate}`
                    : ""}
                </HoverPrefetchLink>
              ) : (
                <span className="text-[var(--muted)]">
                  {t("releases.noRelease")}
                </span>
              )}
            </DetailRow>
            <DetailRow label={t("tasks.colOwner")}>
              <div className="space-y-2">
                {canAssign && users.length > 0 ? (
                  <Select
                    value={task.ownerId ?? NONE}
                    onValueChange={(value) => void onAssign(value)}
                    disabled={pending}
                  >
                    <SelectTrigger
                      aria-label={t("tasks.assignTo")}
                      className="h-8 w-full min-w-0 justify-between px-2.5 text-[12px]"
                    >
                      <span className="flex min-w-0 items-center gap-2 truncate">
                        {task.owner ? (
                          <>
                            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[9.5px] font-semibold text-[var(--primary)]">
                              {task.owner.name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="truncate font-medium text-[var(--ink)]">
                              {task.owner.name}
                            </span>
                          </>
                        ) : (
                          <span className="text-[var(--muted)]">
                            {t("common.unassigned")}
                          </span>
                        )}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>
                        <span className="text-[var(--muted)]">
                          {t("common.unassigned")}
                        </span>
                      </SelectItem>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          <span className="inline-flex items-center gap-2">
                            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[9.5px] font-semibold text-[var(--primary)]">
                              {u.name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="truncate">{u.name}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : task.owner ? (
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[10px] font-semibold text-[var(--primary)]">
                      {task.owner.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="truncate font-medium">
                      {task.owner.name}
                    </span>
                  </span>
                ) : (
                  <span className="text-[var(--muted)]">
                    {t("common.unassigned")}
                  </span>
                )}
                {canClaim || canRelease ? (
                  <div className="flex items-center gap-1.5">
                    {canClaim ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-7 w-full justify-center gap-1.5 bg-[var(--primary-soft)] text-[11.5px] font-medium text-[var(--primary)] hover:bg-[var(--primary-soft)]/80"
                        disabled={pending}
                        onClick={() => void onClaim()}
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("tasks.claimTask")}
                      </Button>
                    ) : null}
                    {canRelease ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[11.5px] font-medium text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                        disabled={pending}
                        onClick={() => void onRelease()}
                      >
                        <UserMinus className="h-3 w-3" aria-hidden="true" />
                        {t("tasks.releaseTask")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </DetailRow>
            <DetailRow label={t("tasks.colKind")}>
              <span className="font-mono text-[12px]">{task.kind}</span>
            </DetailRow>
            {task.sourceTask ? (
              <DetailRow label={t("tasks.sourceTaskLabel")}>
                <HoverPrefetchLink
                  href={`/tasks/${task.sourceTask.id}`}
                  className="font-mono text-[12px] text-[var(--primary)] hover:underline"
                >
                  {task.sourceTask.code}
                </HoverPrefetchLink>
              </DetailRow>
            ) : null}
            {(task.followUpTasks ?? []).length > 0 ? (
              <DetailRow label={t("tasks.followUpTasksLabel")}>
                <span className="flex flex-wrap gap-1.5">
                  {(task.followUpTasks ?? []).map((ft) => (
                    <HoverPrefetchLink
                      key={ft.id}
                      href={`/tasks/${ft.id}`}
                      className="font-mono text-[12px] text-[var(--primary)] hover:underline"
                    >
                      {ft.code}
                    </HoverPrefetchLink>
                  ))}
                </span>
              </DetailRow>
            ) : null}
            <DetailRow label={t("tasks.colCreated")}>
              {task.createdAt?.slice(0, 10) ?? "—"}
            </DetailRow>
            <DetailRow label={t("tasks.colStart")}>
              {task.startDate ?? "—"}
            </DetailRow>
            <DetailRow label={t("tasks.colDone")}>
              {task.endDate ?? "—"}
            </DetailRow>
            <DetailRow label={t("tasks.developerEffortLabel")}>
              {task.developerEffort != null
                ? t("tasks.effortMinutes", { minutes: task.developerEffort })
                : task.developerEffortHours != null
                  ? t("tasks.effortMinutes", {
                      minutes: Math.round(task.developerEffortHours * 60),
                    })
                  : t("tasks.effortEmpty")}
            </DetailRow>
            <DetailRow label={t("tasks.qaEffortLabel")}>
              {task.qaEffort != null
                ? t("tasks.effortMinutes", { minutes: task.qaEffort })
                : task.qaEffortHours != null
                  ? t("tasks.effortMinutes", {
                      minutes: Math.round(task.qaEffortHours * 60),
                    })
                  : t("tasks.effortEmpty")}
            </DetailRow>
          </DetailCard>
        }
        main={
          <>

      {canEdit && isEditing ? (
        <form onSubmit={onSaveFields} className={formCardClassName("max-w-3xl")}>
          <FormCardHeader title={t("tasks.editTask")} />
          <FormCardBody className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">{t("tasks.colTitle")}</Label>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-details">{t("tasks.colDetails")}</Label>
              <Textarea
                id="task-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={6}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-links">{t("tasks.colLinks")}</Label>
              <Textarea
                id="task-links"
                value={relatedLinks}
                onChange={(e) => setRelatedLinks(e.target.value)}
                rows={2}
              />
            </div>
          </FormCardBody>
          <FormCardFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={onToggleEdit}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("tasks.saveTask")}
            </Button>
          </FormCardFooter>
        </form>
      ) : hasCustomDetails || hasLinks ? (
        <section className="max-w-3xl min-w-0 space-y-2 text-[13px]">
          <h2 className="font-semibold">{t("tasks.colDetails")}</h2>
          {hasCustomDetails ? (
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
              {task.description}
            </p>
          ) : null}
          {hasLinks ? (
            <ul className="min-w-0 space-y-1">
              {task.relatedLinks.map((href) => (
                <li key={href} className="min-w-0">
                  <a
                    href={href}
                    className="break-all text-[var(--primary)] hover:underline [overflow-wrap:anywhere]"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {href}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <TaskGivenInfo task={task} />

      {task.status === "FAILED_QA" && task.latestQaFailNote ? (
        <section className="max-w-3xl rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          <h2 className="text-sm font-semibold">
            {t("tasks.qaFailedNoteTitle")}
          </h2>
          <p className="mt-1 whitespace-pre-wrap text-[13px] text-[var(--ink)] [overflow-wrap:anywhere]">
            {task.latestQaFailNote}
          </p>
        </section>
      ) : null}

      {error ? (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}

      {showComplete ? (
        <form onSubmit={onComplete} className={formCardClassName("max-w-3xl")}>
          <FormCardHeader
            title={
              isBugBackToOwner
                ? t("tasks.sendToBugOwnerTitle")
                : isPbiHandoff
                  ? t("tasks.createQaTaskTitle")
                  : t("tasks.completeTitle")
            }
            description={
              isBugBackToOwner
                ? t("tasks.sendToBugOwnerHint", {
                    name:
                      task.backlogItem.createdBy?.name ??
                      t("common.unassigned"),
                  })
                : isPbiHandoff
                  ? t("tasks.createQaTaskHint")
                  : t("tasks.completeHint")
            }
          />
          <FormCardBody className="space-y-4">
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="dev-effort" required>
                {t("tasks.colEffort")}
              </Label>
              <Input
                id="dev-effort"
                type="number"
                min="1"
                step="1"
                value={devEffortMinutes}
                onChange={(e) => setDevEffortMinutes(e.target.value)}
                required
              />
            </div>
          </FormCardBody>
          <FormCardFooter>
            <Button type="submit" disabled={pending}>
              {isBugBackToOwner
                ? t("tasks.sendToBugOwnerButton", {
                    name:
                      task.backlogItem.createdBy?.name ??
                      t("common.unassigned"),
                  })
                : isPbiHandoff
                  ? t("tasks.createQaTaskButton")
                  : t("tasks.markDone")}
            </Button>
          </FormCardFooter>
        </form>
      ) : null}

      {showResult ? (
        <section className={formCardClassName("max-w-3xl")}>
          <FormCardHeader
            title={t("tasks.qaResultTitle")}
            description={t("tasks.qaResultHint")}
          />
          <FormCardBody className="space-y-4">
            {missingQaTestCases ? (
              <p
                role="status"
                className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)]"
              >
                {t("tasks.qaTestCaseRequired")}
              </p>
            ) : null}
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="qa-effort" required>
                {t("tasks.colEffort")}
              </Label>
              <Input
                id="qa-effort"
                type="number"
                min="1"
                step="1"
                value={qaEffortMinutes}
                onChange={(e) => setQaEffortMinutes(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qa-note">{t("tasks.qaNote")}</Label>
              <Textarea
                id="qa-note"
                value={qaNote}
                onChange={(e) => setQaNote(e.target.value)}
                rows={2}
              />
            </div>
          </FormCardBody>
          <FormCardFooter>
            {task.kind === "QA" && task.backlogItem.kind === "PBI" ? (
              <HoverPrefetchLink
                href={`/issues/new?project=${task.projectId}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "default" }),
                )}
              >
                {t("tasks.createBugFromTest")}
              </HoverPrefetchLink>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              disabled={pending || missingQaTestCases}
              onClick={() => {
                if (!qaNote.trim()) {
                  setError(t("tasks.qaFailNoteRequired"));
                  return;
                }
                setError(null);
                setQaFailConfirmOpen(true);
              }}
            >
              {task.kind === "QA"
                ? t("tasks.resendToDev")
                : t("tasks.qaFail")}
            </Button>
            <Button
              type="button"
              disabled={pending || missingQaTestCases}
              onClick={() => void onQaResult("pass")}
            >
              {t("tasks.qaPass")}
            </Button>
          </FormCardFooter>
          <ConfirmDialog
            open={qaFailConfirmOpen}
            title={t("tasks.qaFailConfirmTitle")}
            description={t("tasks.qaFailConfirmBody")}
            confirmLabel={t("tasks.qaFail")}
            cancelLabel={t("common.cancel")}
            danger
            pending={pending}
            onOpenChange={setQaFailConfirmOpen}
            onConfirm={() => void onQaResult("fail")}
          />
        </section>
      ) : null}

      {showRePull ? (
        <section className={formCardClassName("max-w-3xl")}>
          <FormCardHeader
            title={t("tasks.qaFailedTitle")}
            description={t("tasks.qaFailedHint")}
          />
          <FormCardFooter>
            <Button
              type="button"
              disabled={pending}
              onClick={() => void onRePull()}
            >
              {t("tasks.rePull")}
            </Button>
          </FormCardFooter>
        </section>
      ) : null}

      <section className="rounded-[var(--radius-panel)] border border-[var(--border)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">
                {t("tasks.linkedTestCases")} ({task.testCases.length})
              </h2>
              {task.testCases.length > 0 ? (() => {
                const passCount = task.testCases.filter((tc) => tc.status === "PASS").length;
                const failCount = task.testCases.filter((tc) => tc.status === "FAIL").length;
                const warnCount = task.testCases.filter((tc) => tc.status === "WARNING").length;
                const notRunCount = task.testCases.filter((tc) => tc.status === "NOT_RUN").length;
                return (
                  <span className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums text-[var(--muted)]">
                    {passCount > 0 ? (
                      <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 text-[var(--mark-resolved)]">
                        {passCount} PASS
                      </span>
                    ) : null}
                    {failCount > 0 ? (
                      <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 text-[var(--danger)]">
                        {failCount} FAIL
                      </span>
                    ) : null}
                    {warnCount > 0 ? (
                      <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 text-[var(--ink)]">
                        {warnCount} WARN
                      </span>
                    ) : null}
                    {notRunCount > 0 ? (
                      <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5">
                        {notRunCount} NOT RUN
                      </span>
                    ) : null}
                  </span>
                );
              })() : null}
            </div>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              {t("tasks.linkedTestCasesHint")}
            </p>
          </div>
          {canLinkCases ? (
            <HoverPrefetchLink
              href={`/test-cases/new?taskId=${task.id}&backlogItemId=${task.backlogItemId}&returnTo=${encodeURIComponent(`/tasks/${task.id}`)}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              {t("tasks.newTestCase")}
            </HoverPrefetchLink>
          ) : null}
        </div>
        <div className="space-y-4 px-4 py-4">
          {canLinkCases ? (
            <div className="space-y-1.5">
              <Label htmlFor="link-existing-test-case">
                {t("tasks.linkExistingTestCase")}
              </Label>
              <TestCaseSearchSelect
                id="link-existing-test-case"
                excludeIds={task.testCases.map((row) => row.id)}
                onSelect={(testCase) => void linkExistingTestCase(testCase)}
                disabled={linking}
              />
            </div>
          ) : null}
          {task.testCases.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              {t("tasks.noLinkedTestCases")}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
              {task.testCases.map((testCase) => (
                <li
                  key={testCase.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-[var(--hover)]"
                >
                  <HoverPrefetchLink
                    href={`/test-cases/${testCase.id}`}
                    className="flex min-w-0 flex-1 flex-col gap-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[12px] text-[var(--muted)]">
                          {testCase.code}
                        </span>{" "}
                        <span className="text-sm font-medium text-[var(--ink)]">
                          {testCase.title}
                        </span>
                        {testCase.feature || testCase.page || testCase.suite ? (
                          <span className="ml-2 rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] text-[var(--muted)]">
                            {testCase.feature && testCase.page
                              ? `${testCase.feature} · ${testCase.page}`
                              : testCase.suite}
                          </span>
                        ) : null}
                      </div>
                      <StatusBadge status={testCase.status} kind="testCase" />
                    </div>
                    {testCase.steps?.trim() || testCase.expectedResult?.trim() ? (
                      <div className="space-y-0.5 text-xs text-[var(--muted)]">
                        {testCase.steps?.trim() ? (
                          <p className="line-clamp-1">
                            <span className="font-medium text-[var(--ink)]/80">
                              {t("testCases.stepsLabel")}:
                            </span>{" "}
                            {testCase.steps.trim()}
                          </p>
                        ) : null}
                        {testCase.expectedResult?.trim() ? (
                          <p className="line-clamp-1">
                            <span className="font-medium text-[var(--ink)]/80">
                              {t("testCases.expectedResultLabel")}:
                            </span>{" "}
                            {testCase.expectedResult.trim()}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </HoverPrefetchLink>
                  {canLinkCases ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-[var(--muted)] hover:text-[var(--danger)]"
                      disabled={linking}
                      aria-label={t("tasks.unlinkTestCase")}
                      title={t("tasks.unlinkTestCase")}
                      onClick={() => void unlinkTestCase(testCase)}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {(task.workLogs ?? []).length > 0 ? (
        <section className="rounded-[var(--radius-panel)] border border-[var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">
                {t("tasks.workLogTitle")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {t("tasks.workLogHint")}
              </p>
            </div>
            {task.workLogSummary ? (
              <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-[var(--muted)]">
                <span>
                  DEV:{" "}
                  <strong className="text-[var(--ink)]">
                    {task.workLogSummary.devMinutes}m
                  </strong>
                </span>
                <span>
                  QA:{" "}
                  <strong className="text-[var(--ink)]">
                    {task.workLogSummary.qaMinutes}m
                  </strong>
                </span>
                <span>
                  {t("tasks.workLogTotal")}:{" "}
                  <strong className="text-[var(--ink)]">
                    {task.workLogSummary.totalMinutes}m
                  </strong>
                </span>
              </div>
            ) : null}
          </div>
          <ul className="divide-y divide-[var(--border)]">
            {(task.workLogs ?? []).map((log) => (
              <li
                key={log.id}
                className="flex flex-col gap-1 px-4 py-3 text-[13px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--muted)]">
                      #{log.round}
                    </span>
                    <span className="font-medium text-[var(--ink)]">
                      {t(`tasks.workLogAction.${log.action}`)}
                    </span>
                    <span className="text-xs text-[var(--muted)]">
                      {log.actor.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs tabular-nums text-[var(--muted)]">
                    <span className="font-medium text-[var(--ink)]">
                      {log.effortMinutes}m
                    </span>
                    <span>{log.createdAt.slice(0, 16).replace("T", " ")}</span>
                  </div>
                </div>
                {log.note ? (
                  <p className="whitespace-pre-wrap text-xs text-[var(--muted)] [overflow-wrap:anywhere]">
                    {log.note}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {chatSlot}
          </>
        }
      />
    </div>
  );
}
