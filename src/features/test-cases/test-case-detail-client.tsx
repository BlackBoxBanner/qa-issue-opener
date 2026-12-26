"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { IssueSearchSelect } from "@/components/issue-search-select";
import { TestCaseCodeFields } from "@/components/test-case-code-fields";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { useT } from "@/i18n/locale-provider";
import {
  mapApiError,
  testCasePlatformLabel,
  testCasePriorityLabel,
  testCaseStatusLabel,
} from "@/i18n/labels";
import { canManageTestCases } from "@/lib/permissions";
import { workLinksFromBacklogOption } from "@/lib/qa-loop";
import {
  TEST_CASE_PLATFORM_VALUES,
  TEST_CASE_PRIORITY_VALUES,
  TEST_CASE_STATUS_VALUES,
  type AppRole,
} from "@/lib/types";

type Detail = {
  id: string;
  projectId?: string | null;
  code: string;
  feature: string | null;
  page: string | null;
  title: string;
  suite: string;
  precondition: string;
  steps: string;
  expectedResult: string;
  actualResult: string;
  remarks: string;
  status: string;
  priority: string;
  platform: string;
  sortOrder: number;
  testedAt: string | null;
  issueId: string | null;
  taskId: string | null;
  backlogItemId: string | null;
  createdAt: string;
  updatedAt: string;
  canManage: boolean;
  createdBy: { id: string; name: string; username: string; role: string };
  updatedBy: { id: string; name: string; username: string; role: string };
  issue: { id: string; code: string; title: string; status: string } | null;
  task: { id: string; description: string; status: string } | null;
  backlogItem: {
    id: string;
    code: string;
    title: string;
    kind: string;
  } | null;
};

function toDateInput(value: string | null) {
  if (!value) return "";
  try {
    return format(parseISO(value), "yyyy-MM-dd");
  } catch {
    return "";
  }
}

function FieldBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[12px] font-medium text-[var(--muted)]">
        {label}
      </p>
      <p className="whitespace-pre-wrap text-sm text-[var(--ink)] [overflow-wrap:anywhere]">
        {value.trim() ? value : "—"}
      </p>
    </div>
  );
}

export function TestCaseDetailClient({
  testCase: initial,
  userRole,
}: {
  testCase: Detail;
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const canManage = canManageTestCases(userRole);
  const isStructured = Boolean(initial.feature && initial.page);
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(initial.code);
  const [feature, setFeature] = useState(initial.feature ?? "");
  const [page, setPage] = useState(initial.page ?? "");
  const [title, setTitle] = useState(initial.title);
  const [precondition, setPrecondition] = useState(initial.precondition);
  const [steps, setSteps] = useState(initial.steps);
  const [expectedResult, setExpectedResult] = useState(initial.expectedResult);
  const [actualResult, setActualResult] = useState(initial.actualResult);
  const [remarks, setRemarks] = useState(initial.remarks);
  const [status, setStatus] = useState(initial.status);
  const [priority, setPriority] = useState(initial.priority);
  const [platform, setPlatform] = useState(initial.platform);
  const [testedAt, setTestedAt] = useState(toDateInput(initial.testedAt));
  const [issueId, setIssueId] = useState(initial.issueId ?? "");
  const [backlogItemId, setBacklogItemId] = useState(
    initial.backlogItemId ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/test-cases/${initial.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(isStructured ? { feature, page, suite: feature } : { code }),
        title,
        precondition,
        steps,
        expectedResult,
        actualResult,
        remarks,
        status,
        priority,
        platform,
        testedAt: testedAt || null,
        issueId: issueId.trim() || null,
        backlogItemId: backlogItemId.trim() || null,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        mapApiError(
          typeof data.error === "string" ? data.error : "Update failed",
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.testCaseUpdated"));
    setEditing(false);
    router.refresh();
  }

  function onDelete() {
    setDeleteOpen(true);
  }

  async function confirmDelete() {
    setDeleteOpen(false);
    setDeleting(true);
    setError(null);
    const res = await fetch(`/api/test-cases/${initial.id}`, {
      method: "DELETE",
    });
    setDeleting(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        mapApiError(
          typeof data.error === "string" ? data.error : "Delete failed",
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.testCaseDeleted"));
    router.push(
      initial.projectId
        ? `/projects/${initial.projectId}/test-cases`
        : "/test-cases",
    );
    router.refresh();
  }

  const listHref = initial.projectId
    ? `/projects/${initial.projectId}/test-cases`
    : "/test-cases";

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { href: listHref, label: t("testCases.breadcrumb") },
          { label: initial.code },
        ]}
      />

      <div className="space-y-4 border-b border-[var(--border)] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <p className="font-mono text-xs text-[var(--muted)]">
              {initial.code}
            </p>
            <h1 className="text-[17px] font-semibold leading-snug text-[var(--ink)]">
              {initial.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={initial.status} kind="testCase" />
              {initial.feature ? (
                <span className="rounded-md bg-[var(--hover)] px-2 py-0.5 text-xs text-[var(--muted)]">
                  {initial.feature}
                  {initial.page ? ` · ${initial.page}` : ""}
                </span>
              ) : null}
              <span className="text-xs text-[var(--muted)]">
                {testCasePriorityLabel(initial.priority, t)}
                {" · "}
                {testCasePlatformLabel(initial.platform, t)}
              </span>
            </div>
          </div>

          {canManage ? (
            <div className="flex flex-wrap gap-2">
              {!editing ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditing(true)}
                >
                  {t("testCases.editTitle")}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={deleting}
                onClick={onDelete}
              >
                {t("testCases.delete")}
              </Button>
            </div>
          ) : null}
        </div>

        {!canManage ? (
          <p className="text-sm text-[var(--muted)]">
            {t("testCases.readOnlyHint")}
          </p>
        ) : null}

        {editing && canManage ? (
          <form
            onSubmit={onSave}
            className="space-y-4 border-t border-[var(--border)] pt-4"
          >
            {isStructured ? (
              <TestCaseCodeFields
                feature={feature}
                page={page}
                onFeatureChange={setFeature}
                onPageChange={setPage}
                existingCode={initial.code}
                keepExistingNumber={
                  feature === initial.feature && page === initial.page
                }
              />
            ) : (
              <div className="space-y-2">
                <Label htmlFor="edit-code">{t("testCases.codeLabel")}</Label>
                <Input
                  id="edit-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  className="font-mono"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="edit-title">{t("testCases.titleLabel")}</Label>
              <Input
                id="edit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-pre">
                {t("testCases.preconditionLabel")}
              </Label>
              <Textarea
                id="edit-pre"
                value={precondition}
                onChange={(e) => setPrecondition(e.target.value)}
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-steps">{t("testCases.stepsLabel")}</Label>
              <Textarea
                id="edit-steps"
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                rows={4}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-expected">
                  {t("testCases.expectedResultLabel")}
                </Label>
                <Textarea
                  id="edit-expected"
                  value={expectedResult}
                  onChange={(e) => setExpectedResult(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-actual">
                  {t("testCases.actualResultLabel")}
                </Label>
                <Textarea
                  id="edit-actual"
                  value={actualResult}
                  onChange={(e) => setActualResult(e.target.value)}
                  rows={3}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-remarks">
                {t("testCases.remarksLabel")}
              </Label>
              <Textarea
                id="edit-remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={2}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label>{t("testCases.statusLabel")}</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TEST_CASE_STATUS_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {testCaseStatusLabel(value, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("testCases.priorityLabel")}</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TEST_CASE_PRIORITY_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {testCasePriorityLabel(value, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("testCases.platformLabel")}</Label>
                <Select value={platform} onValueChange={setPlatform}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TEST_CASE_PLATFORM_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {testCasePlatformLabel(value, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-tested">
                  {t("testCases.testedAtLabel")}
                </Label>
                <DatePicker
                  id="edit-tested"
                  value={testedAt}
                  onChange={setTestedAt}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-issue">{t("testCases.issueIdLabel")}</Label>
              <IssueSearchSelect
                id="edit-issue"
                value={backlogItemId || issueId}
                selectedTitle={
                  initial.backlogItem
                    ? `${initial.backlogItem.code} ${initial.backlogItem.title}`
                    : initial.issue
                      ? `${initial.issue.code} ${initial.issue.title}`
                      : undefined
                }
                onChange={(_next, item) => {
                  const links = workLinksFromBacklogOption(
                    item ? { id: item.id, issueId: item.issueId } : null,
                  );
                  setBacklogItemId(links.backlogItemId ?? "");
                  setIssueId(links.issueId ?? "");
                }}
              />
            </div>

            {error ? (
              <p className="text-sm text-[var(--danger)]" role="alert">
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={loading}>
                {loading ? t("common.saving") : t("testCases.submitSave")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setEditing(false);
                  setError(null);
                }}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 border-t border-[var(--border)] pt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBlock
                label={t("testCases.preconditionLabel")}
                value={initial.precondition}
              />
              <FieldBlock
                label={t("testCases.testedAtLabel")}
                value={
                  initial.testedAt
                    ? format(parseISO(initial.testedAt), "dd/MM/yyyy")
                    : t("testCases.neverTested")
                }
              />
            </div>
            <FieldBlock
              label={t("testCases.stepsLabel")}
              value={initial.steps}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldBlock
                label={t("testCases.expectedResultLabel")}
                value={initial.expectedResult}
              />
              <FieldBlock
                label={t("testCases.actualResultLabel")}
                value={initial.actualResult}
              />
            </div>
            <FieldBlock
              label={t("testCases.remarksLabel")}
              value={initial.remarks}
            />
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[var(--muted)]">
                {t("testCases.linkedIssue")}
              </p>
              {initial.backlogItem ? (
                <HoverPrefetchLink
                  href={`/backlog/${initial.backlogItem.id}`}
                  className="text-sm font-medium text-[var(--primary)] hover:underline"
                >
                  <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                    {initial.backlogItem.code}
                  </span>
                  {initial.backlogItem.title}
                </HoverPrefetchLink>
              ) : initial.issue ? (
                <HoverPrefetchLink
                  href={`/issues/${initial.issue.id}`}
                  className="text-sm font-medium text-[var(--primary)] hover:underline"
                >
                  <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                    {initial.issue.code}
                  </span>
                  {initial.issue.title}
                </HoverPrefetchLink>
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  {t("testCases.noLinkedIssue")}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[var(--muted)]">
                {t("testCases.linkedTask")}
              </p>
              {initial.task ? (
                <HoverPrefetchLink
                  href={`/tasks/${initial.task.id}`}
                  className="text-sm font-medium text-[var(--primary)] hover:underline"
                >
                  {("code" in initial.task && initial.task.code) ? (
                    <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                      {String(initial.task.code)}
                    </span>
                  ) : null}
                  {initial.task.description || initial.task.id}
                </HoverPrefetchLink>
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  {t("testCases.noLinkedTask")}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[var(--muted)]">
                {t("testCases.linkedBacklogItem")}
              </p>
              {initial.backlogItem ? (
                <HoverPrefetchLink
                  href={`/backlog/${initial.backlogItem.id}`}
                  className="text-sm font-medium text-[var(--primary)] hover:underline"
                >
                  <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                    {initial.backlogItem.code}
                  </span>
                  {initial.backlogItem.title}
                </HoverPrefetchLink>
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  {t("testCases.noLinkedBacklogItem")}
                </p>
              )}
            </div>
            {error ? (
              <p className="text-sm text-[var(--danger)]" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title={t("common.delete")}
        description={t("testCases.deleteConfirm")}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        danger
        pending={deleting}
        onOpenChange={setDeleteOpen}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
