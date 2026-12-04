"use client";

import { FormEvent, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Lock, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { AssigneeOption } from "@/components/assignee-badge";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import { SeverityBadge } from "@/components/severity-badge";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/locale-provider";
import {
  localizedIssueScopes,
  localizedIssueSeverities,
  mapApiError,
  statusLabel,
} from "@/i18n/labels";
import type {
  AppIssueScope,
  AppIssueSeverity,
  AppIssueStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { DatePicker } from "@/components/ui/date-picker";
import { CopyAgentPromptButton } from "@/components/copy-agent-prompt-button";
import { isCalendarDateOverdue } from "@/lib/due-buckets";
import {
  TestCaseSearchSelect,
  type TestCaseOption,
} from "@/components/test-case-search-select";

type LinkedTestCase = {
  id: string;
  code: string;
  title: string;
  status: string;
};

type IssueDetail = {
  id: string;
  code: string;
  title: string;
  description: string;
  expectedResult: string;
  actualResult: string;
  reproductionSteps: string;
  mediaUrls: string[];
  scope: AppIssueScope;
  severity: AppIssueSeverity | null;
  status: AppIssueStatus;
  acknowledgedAt: string | null;
  createdById: string;
  assigneeId: string | null;
  startDate: string | null;
  dueDate: string | null;
  testCases: LinkedTestCase[];
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string; username: string; role: string };
  assignee: { id: string; name: string; username: string; role: string } | null;
};

type Developer = { id: string; name: string; username: string };

const UNASSIGNED = "__unassigned__";
const UNSET_SEVERITY = "__unset__";

export function IssueDetailClient({
  issue: initial,
  developers,
  canEdit,
  canDelete,
  canAssign,
  canEditSeverity,
  canChangeStatus,
  canCopyAgentPrompt,
  canManageTestCases,
  canEditDates,
  statusOptions,
  historySlot,
  chatSlot,
}: {
  issue: IssueDetail;
  developers: Developer[];
  canEdit: boolean;
  canDelete: boolean;
  canAssign: boolean;
  canEditSeverity: boolean;
  canChangeStatus: boolean;
  canCopyAgentPrompt: boolean;
  canManageTestCases: boolean;
  canEditDates: boolean;
  statusOptions: AppIssueStatus[];
  historySlot: ReactNode;
  chatSlot: ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const [issue, setIssue] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [expectedResult, setExpectedResult] = useState(initial.expectedResult);
  const [actualResult, setActualResult] = useState(initial.actualResult);
  const [reproductionSteps, setReproductionSteps] = useState(
    initial.reproductionSteps,
  );
  const [scope, setScope] = useState<AppIssueScope>(initial.scope);
  const [severity, setSeverity] = useState<AppIssueSeverity | "">(
    initial.severity ?? "",
  );
  const [mediaUrls, setMediaUrls] = useState<string[]>(
    initial.mediaUrls.length ? initial.mediaUrls : [""],
  );
  const [status, setStatus] = useState<AppIssueStatus>(
    statusOptions[0] ?? initial.status,
  );
  const [assigneeId, setAssigneeId] = useState(initial.assigneeId ?? "");
  const [startDate, setStartDate] = useState(initial.startDate ?? "");
  const [dueDate, setDueDate] = useState(initial.dueDate ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingDates, setSavingDates] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingSeverity, setSavingSeverity] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [linkingTestCase, setLinkingTestCase] = useState(false);
  const [editing, setEditing] = useState(false);
  const scopes = localizedIssueScopes(t);
  const severities = localizedIssueSeverities(t);

  async function linkExistingTestCase(testCase: TestCaseOption) {
    if (linkingTestCase) return;
    setLinkingTestCase(true);
    try {
      const res = await fetch(`/api/test-cases/${testCase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issueId: issue.id }),
      });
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
      const data = await res.json().catch(() => ({}));
      const linkedStatus =
        typeof data.testCase?.status === "string"
          ? data.testCase.status
          : testCase.status;
      setIssue((current) => ({
        ...current,
        testCases: current.testCases.some((row) => row.id === testCase.id)
          ? current.testCases.map((row) =>
              row.id === testCase.id ? { ...row, status: linkedStatus } : row,
            )
          : [
              ...current.testCases,
              {
                id: testCase.id,
                code: testCase.code,
                title: testCase.title,
                status: linkedStatus,
              },
            ].sort((a, b) => a.code.localeCompare(b.code)),
      }));
      toast.success(t("toasts.testCaseLinked"));
      router.refresh();
    } finally {
      setLinkingTestCase(false);
    }
  }

  async function saveEdits(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          expectedResult,
          actualResult,
          reproductionSteps,
          mediaUrls: cleanMediaUrls(mediaUrls),
          scope,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          mapApiError(
            typeof data.error === "string" ? data.error : "Update failed",
            t,
          ),
        );
        return;
      }
      const data = await res.json();
      setIssue((prev) => ({ ...prev, ...data.issue }));
      setMediaUrls(data.issue.mediaUrls?.length ? data.issue.mediaUrls : [""]);
      setEditing(false);
      toast.success(t("toasts.issueUpdated"));
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(next: AppIssueStatus) {
    if (!issue.assigneeId) return;
    setSavingStatus(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: next,
          note: note || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : "Status update failed",
            t,
          ),
        );
        return;
      }
      const data = await res.json().catch(() => ({}));
      const syncedStatus =
        next === "RESOLVED" ? "PASS" : next === "REOPENED" ? "FAIL" : null;
      setIssue((prev) => ({
        ...prev,
        status: (data.issue?.status as AppIssueStatus | undefined) ?? next,
        assigneeId: data.issue?.assigneeId ?? prev.assigneeId,
        assignee: data.issue?.assignee ?? prev.assignee,
        acknowledgedAt: data.issue?.acknowledgedAt ?? prev.acknowledgedAt,
        testCases: syncedStatus
          ? prev.testCases.map((row) => ({ ...row, status: syncedStatus }))
          : prev.testCases,
      }));
      toast.success(t("toasts.movedTo", { status: statusLabel(next, t) }));
      setNote("");
      router.refresh();
    } finally {
      setSavingStatus(false);
    }
  }

  async function saveAssignee() {
    const nextId = assigneeId || null;
    if (nextId === (issue.assigneeId ?? null)) {
      toast.message(t("toasts.assigneeUnchanged"));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assigneeId: nextId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : "Assignee update failed",
            t,
          ),
        );
        return;
      }
      const data = await res.json();
      setIssue((prev) => ({
        ...prev,
        ...data.issue,
        assigneeId: data.issue.assigneeId ?? null,
        assignee: data.issue.assignee ?? null,
      }));
      toast.success(
        data.issue.assignee
          ? t("toasts.assignedTo", { name: data.issue.assignee.name })
          : t("toasts.issueUnassigned"),
      );
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function saveDates(e: FormEvent) {
    e.preventDefault();
    const nextStart = startDate || null;
    const nextDue = dueDate || null;
    if (
      nextStart === (issue.startDate ?? null) &&
      nextDue === (issue.dueDate ?? null)
    ) {
      toast.message(t("toasts.datesUnchanged"));
      return;
    }
    setSavingDates(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: nextStart,
          dueDate: nextDue,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          mapApiError(
            typeof data.error === "string" ? data.error : "Update failed",
            t,
          ),
        );
        return;
      }
      const data = await res.json();
      setIssue((prev) => ({
        ...prev,
        startDate: data.issue.startDate ?? null,
        dueDate: data.issue.dueDate ?? null,
      }));
      toast.success(t("toasts.issueUpdated"));
      router.refresh();
    } finally {
      setSavingDates(false);
    }
  }

  async function saveSeverity(e: FormEvent) {
    e.preventDefault();
    const next = severity || null;
    if (next === (issue.severity ?? null)) {
      toast.message(t("toasts.severityUnchanged"));
      return;
    }
    setSavingSeverity(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ severity: next }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : "Only developers and admins can set severity",
            t,
          ),
        );
        return;
      }
      const data = await res.json();
      setIssue((prev) => ({
        ...prev,
        severity: data.issue.severity ?? null,
      }));
      toast.success(t("toasts.severityUpdated"));
      router.refresh();
    } finally {
      setSavingSeverity(false);
    }
  }

  async function deleteIssue() {
    if (!canDelete || deleting) return;
    if (!window.confirm(t("issues.deleteConfirm"))) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : "Failed to delete issue",
            t,
          ),
        );
        return;
      }
      toast.success(t("toasts.issueDeleted"));
      router.push("/issues");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const locked = Boolean(issue.acknowledgedAt) && !canEdit;
  const assigneeDirty = (assigneeId || null) !== (issue.assigneeId ?? null);
  const severityDirty = (severity || null) !== (issue.severity ?? null);
  const datesDirty =
    (startDate || null) !== (issue.startDate ?? null) ||
    (dueDate || null) !== (issue.dueDate ?? null);
  const dueOverdue = isCalendarDateOverdue(issue.dueDate, issue.status);
  const showWorkbench =
    canAssign ||
    canChangeStatus ||
    canEditSeverity ||
    canEditDates ||
    locked ||
    canEdit;
  const statusGated = canChangeStatus && !issue.assigneeId;
  const emphasizeAssign = canAssign && !issue.assigneeId;
  const emphasizeSeverity =
    !emphasizeAssign && canEditSeverity && !issue.severity;
  const emphasizeStatus =
    canChangeStatus && !statusGated && !emphasizeAssign && !emphasizeSeverity;
  const nextAction = (() => {
    if (emphasizeAssign) return t("issues.nextAssign");
    if (emphasizeSeverity) return t("issues.nextTriage");
    if (
      canChangeStatus &&
      (issue.status === "READY_TO_SHIP" || issue.status === "SENT_BACK_TO_QA")
    ) {
      return t("issues.nextVerify");
    }
    if (canChangeStatus) return t("issues.nextMoveStatus");
    if (canEdit) return t("issues.nextEditReport");
    return t("issues.nextChatWait");
  })();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/issues"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("issues.breadcrumbIssues")}
        </Link>
        <span className="text-[var(--border-strong)]">/</span>
        <span className="truncate font-mono text-sm text-[var(--muted)]">
          {issue.code}
        </span>
      </div>

      <header className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-4  sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={issue.status} />
              <SeverityBadge severity={issue.severity} />
              <ScopeBadge scope={issue.scope} />
              {locked ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface)] px-2 py-0.5 text-xs text-[var(--muted)]">
                  <Lock className="h-3 w-3" />
                  {t("issues.lockedForQa")}
                </span>
              ) : null}
            </div>
            <h1 className="text-balance text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
              {issue.title}
            </h1>
            <p className="max-w-prose text-sm text-[var(--muted)]">
              {nextAction}
            </p>
          </div>
          {canEdit || canDelete ? (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              {canEdit ? (
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  variant={editing ? "secondary" : "outline"}
                  onClick={() => setEditing((v) => !v)}
                >
                  {editing ? t("issues.cancelEdit") : t("issues.editIssue")}
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  variant="danger"
                  disabled={deleting}
                  onClick={() => void deleteIssue()}
                >
                  <Trash2 className="h-4 w-4" />
                  {deleting
                    ? t("issues.deletingIssue")
                    : t("issues.deleteIssue")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {showWorkbench ? (
          <section className="space-y-3 border-t border-[var(--border)] pt-4">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("issues.nowTitle")}
            </h2>
            {locked ? (
              <p className="flex items-start gap-2 rounded-lg bg-[var(--surface)] px-3 py-2 text-sm text-[var(--muted)]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                {t("issues.lockedExplain")}
              </p>
            ) : null}
            <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] ">
              {canAssign ? (
                <div className="border-b border-[var(--border)] px-4 py-2.5">
                  <div className="grid items-start gap-x-4 gap-y-2 md:grid-cols-[8.5rem_minmax(0,1fr)] md:items-center">
                    <div>
                      <Label htmlFor="issue-assignee">
                        {t("issues.assignee")}
                      </Label>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        {t("issues.assigneeHint")}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center md:col-start-2">
                      <div className="min-w-0 flex-1">
                        <Select
                          value={assigneeId || UNASSIGNED}
                          onValueChange={(value) =>
                            setAssigneeId(value === UNASSIGNED ? "" : value)
                          }
                          disabled={saving}
                        >
                          <SelectTrigger id="issue-assignee">
                            <SelectValue placeholder={t("common.unassigned")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem
                              value={UNASSIGNED}
                              textValue={t("common.unassigned")}
                            >
                              <AssigneeOption
                                name={t("common.unassigned")}
                                unassigned
                              />
                            </SelectItem>
                            {developers.length > 0 ? <SelectSeparator /> : null}
                            {developers.map((developer) => (
                              <SelectItem
                                key={developer.id}
                                value={developer.id}
                                textValue={developer.name}
                              >
                                <AssigneeOption name={developer.name} />
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        type="button"
                        variant={
                          emphasizeAssign && assigneeDirty
                            ? "default"
                            : "outline"
                        }
                        className="w-full sm:w-auto"
                        disabled={saving || !assigneeDirty}
                        onClick={() => void saveAssignee()}
                      >
                        {saving
                          ? t("common.saving")
                          : emphasizeAssign
                            ? t("issues.assignOwner")
                            : t("issues.saveAssignee")}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
              {canEditSeverity ? (
                <form
                  className="border-b border-[var(--border)] px-4 py-2.5"
                  onSubmit={(e) => void saveSeverity(e)}
                >
                  <div className="grid items-start gap-x-4 gap-y-2 md:grid-cols-[8.5rem_minmax(0,1fr)] md:items-center">
                    <Label htmlFor="issue-severity">
                      {t("issues.severity")}
                    </Label>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center md:col-start-2">
                      <div className="min-w-0 flex-1">
                        <Select
                          value={severity || UNSET_SEVERITY}
                          onValueChange={(value) =>
                            setSeverity(
                              value === UNSET_SEVERITY
                                ? ""
                                : (value as AppIssueSeverity),
                            )
                          }
                          disabled={savingSeverity}
                        >
                          <SelectTrigger id="issue-severity">
                            <SelectValue
                              placeholder={t("issues.severityUnset")}
                            />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem
                              value={UNSET_SEVERITY}
                              textValue={t("issues.severityUnset")}
                            >
                              {t("issues.severityUnset")}
                            </SelectItem>
                            {severities.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        type="submit"
                        variant={
                          emphasizeSeverity && severityDirty
                            ? "default"
                            : "outline"
                        }
                        className="w-full sm:w-auto"
                        disabled={savingSeverity || !severityDirty}
                      >
                        {savingSeverity
                          ? t("common.saving")
                          : t("issues.saveSeverity")}
                      </Button>
                    </div>
                  </div>
                </form>
              ) : null}
              {canEditDates ? (
                <form
                  className="border-b border-[var(--border)] px-4 py-2.5"
                  onSubmit={(e) => void saveDates(e)}
                >
                  <div className="grid items-start gap-x-4 gap-y-3 md:grid-cols-[8.5rem_minmax(0,1fr)]">
                    <div>
                      <p className="text-sm font-medium text-[var(--ink)]">
                        {t("issues.dueDate")}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        {t("issues.dueDateHint")}
                      </p>
                    </div>
                    <div className="flex flex-col gap-3 md:col-start-2">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="space-y-1">
                          <span className="text-xs font-medium text-[var(--muted)]">
                            {t("issues.startDate")}
                          </span>
                          <DatePicker
                            id="issue-start-date"
                            value={startDate}
                            onChange={setStartDate}
                            disabled={savingDates}
                          />
                        </label>
                        <label className="space-y-1">
                          <span
                            className={cn(
                              "text-xs font-medium",
                              dueOverdue
                                ? "text-rose-600"
                                : "text-[var(--muted)]",
                            )}
                          >
                            {t("issues.dueDate")}
                          </span>
                          <DatePicker
                            id="issue-due-date"
                            value={dueDate}
                            onChange={setDueDate}
                            disabled={savingDates}
                          />
                        </label>
                      </div>
                      <Button
                        type="submit"
                        variant={datesDirty ? "default" : "outline"}
                        className="w-full sm:w-auto"
                        disabled={savingDates || !datesDirty}
                      >
                        {savingDates
                          ? t("common.saving")
                          : t("issues.saveDates")}
                      </Button>
                    </div>
                  </div>
                </form>
              ) : null}
              {canChangeStatus ? (
                <div className={cn("px-4 py-2.5", statusGated && "opacity-70")}>
                  <div className="grid items-start gap-x-4 gap-y-2 md:grid-cols-[8.5rem_minmax(0,1fr)] md:items-center">
                    <div>
                      <Label htmlFor="issue-next-status">
                        {t("issues.nextStatus")}
                      </Label>
                      {statusGated ? (
                        <p className="mt-0.5 text-xs text-[var(--muted)]">
                          {t("issues.statusNeedsAssignee")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-2 md:col-start-2">
                      <Select
                        value={status}
                        onValueChange={(value) =>
                          setStatus(value as AppIssueStatus)
                        }
                        disabled={
                          statusGated ||
                          savingStatus ||
                          statusOptions.length === 0
                        }
                      >
                        <SelectTrigger id="issue-next-status">
                          <SelectValue
                            placeholder={t("issues.noMovesLeft", {
                              status: statusLabel(issue.status, t),
                            })}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.length === 0 ? (
                            <SelectItem value={issue.status} disabled>
                              {t("issues.noMovesLeft", {
                                status: statusLabel(issue.status, t),
                              })}
                            </SelectItem>
                          ) : (
                            statusOptions.map((option) => (
                              <SelectItem key={option} value={option}>
                                {statusLabel(option, t)}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                      <Textarea
                        id="issue-status-note"
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={t("issues.notePlaceholder")}
                        disabled={statusGated || savingStatus}
                      />
                      <Button
                        type="button"
                        variant={emphasizeStatus ? "default" : "outline"}
                        className="w-full sm:w-auto sm:self-start"
                        disabled={
                          statusGated ||
                          savingStatus ||
                          statusOptions.length === 0
                        }
                        onClick={() => updateStatus(status)}
                      >
                        {savingStatus
                          ? t("common.updating")
                          : t("issues.applyStatus")}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        <dl className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          <MetaItem label={t("issues.reporter")} value={issue.createdBy.name} />
          <MetaItem
            label={t("issues.assignee")}
            value={issue.assignee?.name ?? t("common.unassigned")}
          />
          <MetaItem
            label={t("issues.created")}
            value={format(new Date(issue.createdAt), "MMM d, yyyy HH:mm")}
          />
          <MetaItem
            label={t("issues.updated")}
            value={format(new Date(issue.updatedAt), "MMM d, yyyy HH:mm")}
          />
        </dl>
      </header>

      <div className="space-y-6">
        {editing && canEdit ? (
          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t("issues.editDetails")}
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {t("issues.editDetailsHint")}
            </p>
            <form onSubmit={saveEdits} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="issue-scope">{t("issues.scope")}</Label>
                <Select
                  value={scope}
                  onValueChange={(value) => setScope(value as AppIssueScope)}
                >
                  <SelectTrigger id="issue-scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {scopes.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("issues.titleLabel")}</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  placeholder={t("issues.titlePlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("issues.expectedResult")}</Label>
                <Textarea
                  rows={3}
                  value={expectedResult}
                  onChange={(e) => setExpectedResult(e.target.value)}
                  required
                  minLength={3}
                  placeholder={t("issues.expectedResultPlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("issues.actualResult")}</Label>
                <Textarea
                  rows={3}
                  value={actualResult}
                  onChange={(e) => setActualResult(e.target.value)}
                  required
                  minLength={3}
                  placeholder={t("issues.actualResultPlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("issues.howToRecreate")}</Label>
                <Textarea
                  rows={6}
                  value={reproductionSteps}
                  onChange={(e) => setReproductionSteps(e.target.value)}
                  required
                  minLength={10}
                  placeholder={t("issues.howToRecreatePlaceholder")}
                />
              </div>
              <MediaUrlsField urls={mediaUrls} onChange={setMediaUrls} />
              <Button type="submit" disabled={saving}>
                {saving ? t("common.saving") : t("issues.saveChanges")}
              </Button>
            </form>
          </section>
        ) : (
          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {t("issues.reportSection")}
              </h2>
              {canCopyAgentPrompt ? (
                <CopyAgentPromptButton issue={issue} />
              ) : null}
            </div>
            <div className="space-y-5 px-4 py-4 sm:px-5 sm:py-5">
              {issue.description.trim() ? (
                <div>
                  <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                    {t("issues.description")}
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--ink)]">
                    {issue.description}
                  </p>
                </div>
              ) : null}
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                  {t("issues.expectedResult")}
                </h3>
                {issue.expectedResult.trim() ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--ink)]">
                    {issue.expectedResult}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {t("issues.noExpectedResult")}
                  </p>
                )}
              </div>
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                  {t("issues.actualResult")}
                </h3>
                {issue.actualResult.trim() ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--ink)]">
                    {issue.actualResult}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {t("issues.noActualResult")}
                  </p>
                )}
              </div>
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                  {t("issues.howToRecreate")}
                </h3>
                {issue.reproductionSteps.trim() ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--ink)]">
                    {issue.reproductionSteps}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {t("issues.noReproductionSteps")}
                  </p>
                )}
              </div>
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                  {t("issues.media")}
                </h3>
                {issue.mediaUrls.length > 0 ? (
                  <ul className="mt-2 space-y-2">
                    {issue.mediaUrls.map((url, index) => (
                      <li key={`${url}-${index}`}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="group flex items-start gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm transition-colors hover:bg-[var(--surface)]"
                        >
                          <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                          <span className="break-all text-[var(--ink)] group-hover:underline">
                            {url}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {t("issues.noMedia")}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {t("issues.linkedTestCases")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {t("issues.linkedTestCasesHint")}
              </p>
            </div>
            {canManageTestCases ? (
              <Link
                href={`/test-cases/new?issueId=${issue.id}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                )}
              >
                {t("issues.newTestCase")}
              </Link>
            ) : null}
          </div>
          <div className="space-y-4 px-4 py-4 sm:px-5">
            {canManageTestCases ? (
              <div className="space-y-1.5">
                <Label htmlFor="link-existing-test-case">
                  {t("issues.linkExistingTestCase")}
                </Label>
                <TestCaseSearchSelect
                  id="link-existing-test-case"
                  excludeIds={issue.testCases.map((row) => row.id)}
                  onSelect={(testCase) => void linkExistingTestCase(testCase)}
                  disabled={linkingTestCase}
                />
              </div>
            ) : null}
            {issue.testCases.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                {t("issues.noLinkedTestCases")}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
                {issue.testCases.map((testCase) => (
                  <li key={testCase.id}>
                    <Link
                      href={`/test-cases/${testCase.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 transition-colors hover:bg-[var(--surface)]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-mono text-xs text-[var(--muted)]">
                          {testCase.code}
                        </p>
                        <p className="truncate text-sm font-medium text-[var(--ink)]">
                          {testCase.title}
                        </p>
                      </div>
                      <StatusBadge status={testCase.status} kind="testCase" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {historySlot}
        {chatSlot}
      </div>
    </div>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[var(--surface)] px-3 py-2">
      <dt className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-[var(--ink)]">
        {value}
      </dd>
    </div>
  );
}
