"use client";

import { FormEvent, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { toast } from "sonner";
import { IssueSearchSelect } from "@/components/issue-search-select";
import { TestCaseCodeFields } from "@/components/test-case-code-fields";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/locale-provider";
import {
  mapApiError,
  testCasePlatformLabel,
  testCasePriorityLabel,
  testCaseStatusLabel,
} from "@/i18n/labels";
import { workLinksFromBacklogOption } from "@/lib/qa-loop";
import {
  TEST_CASE_PLATFORM_VALUES,
  TEST_CASE_PRIORITY_VALUES,
  TEST_CASE_STATUS_VALUES,
} from "@/lib/types";

function FormBlock({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold tracking-tight text-[var(--ink)]">
          {title}
        </h2>
        {hint ? <p className="text-xs text-[var(--muted)]">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function NewTestCaseForm({
  initialIssue = null,
  initialTaskId = "",
  initialBacklogItemId = "",
  initialBacklogItem = null,
  initialTitle = "",
  initialExpectedResult = "",
  returnTo = "",
}: {
  initialIssue?: { id: string; code: string; title: string } | null;
  initialTaskId?: string;
  initialBacklogItemId?: string;
  initialBacklogItem?: {
    id: string;
    code: string;
    title: string;
    issueId: string | null;
  } | null;
  initialTitle?: string;
  initialExpectedResult?: string;
  returnTo?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [feature, setFeature] = useState("");
  const [page, setPage] = useState("");
  const [title, setTitle] = useState(initialTitle);
  const [precondition, setPrecondition] = useState("");
  const [steps, setSteps] = useState("");
  const [expectedResult, setExpectedResult] = useState(initialExpectedResult);
  const [actualResult, setActualResult] = useState("");
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState("NOT_RUN");
  const [priority, setPriority] = useState("MEDIUM");
  const [platform, setPlatform] = useState("ALL");
  const [testedAt, setTestedAt] = useState("");
  const [issueId, setIssueId] = useState(
    initialBacklogItem?.issueId ?? initialIssue?.id ?? "",
  );
  const [backlogItemId, setBacklogItemId] = useState(
    initialBacklogItem?.id ?? initialBacklogItemId,
  );
  const [issueTitle, setIssueTitle] = useState(
    initialBacklogItem
      ? `${initialBacklogItem.code} ${initialBacklogItem.title}`
      : initialIssue
        ? `${initialIssue.code} ${initialIssue.title}`
        : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/test-cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        feature,
        page,
        title,
        suite: feature,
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
        taskId: initialTaskId || null,
        backlogItemId: backlogItemId.trim() || initialBacklogItemId || null,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : "Could not create test case",
          t,
        ),
      );
      return;
    }
    const data = await res.json();
    toast.success(t("toasts.testCaseCreated"));
    if (returnTo) {
      router.push(returnTo);
    } else {
      router.push(`/test-cases/${data.testCase.id}`);
    }
    router.refresh();
  }

  function onCancel() {
    if (returnTo) router.push(returnTo);
    else router.push("/test-cases");
  }

  return (
    <div className="min-w-0 w-full max-w-none space-y-5">
      <Breadcrumbs
        items={[
          { href: returnTo || "/test-cases", label: t("testCases.breadcrumb") },
        ]}
      />

      <PageHeader
        eyebrow={t("nav.newTestCase")}
        title={t("testCases.createTitle")}
        description={t("testCases.createSubtitle")}
      />

      <form onSubmit={onSubmit} className="w-full max-w-none space-y-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.85fr)] xl:items-start">
          <div className="space-y-6 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-6">
            <FormBlock
              title={t("testCases.sectionIdentity")}
              hint={t("testCases.sectionIdentityHint")}
            >
              <TestCaseCodeFields
                feature={feature}
                page={page}
                onFeatureChange={setFeature}
                onPageChange={setPage}
              />

              <div className="space-y-1.5 pt-1">
                <Label htmlFor="tc-title" required>
                  {t("testCases.titleLabel")}
                </Label>
                <Input
                  id="tc-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("testCases.titlePlaceholder")}
                  required
                  maxLength={200}
                />
              </div>
            </FormBlock>

            <div className="border-t border-[var(--border)]" />

            <FormBlock
              title={t("testCases.sectionDefinition")}
              hint={t("testCases.sectionDefinitionHint")}
            >
              <div className="space-y-1.5">
                <Label htmlFor="tc-steps" optional>
                  {t("testCases.stepsLabel")}
                </Label>
                <Textarea
                  id="tc-steps"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  placeholder={t("testCases.stepsPlaceholder")}
                  rows={7}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="tc-precondition" optional>
                    {t("testCases.preconditionLabel")}
                  </Label>
                  <Textarea
                    id="tc-precondition"
                    value={precondition}
                    onChange={(e) => setPrecondition(e.target.value)}
                    placeholder={t("testCases.preconditionPlaceholder")}
                    rows={4}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tc-expected" optional>
                    {t("testCases.expectedResultLabel")}
                  </Label>
                  <Textarea
                    id="tc-expected"
                    value={expectedResult}
                    onChange={(e) => setExpectedResult(e.target.value)}
                    placeholder={t("testCases.expectedResultPlaceholder")}
                    rows={4}
                  />
                </div>
              </div>
            </FormBlock>
          </div>

          <aside className="space-y-6 xl:sticky xl:top-4">
            <div className="space-y-5 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-5">
              <FormBlock
                title={t("testCases.sectionResult")}
                hint={t("testCases.sectionResultHint")}
              >
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <div className="space-y-1.5">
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
                  <div className="space-y-1.5">
                    <Label htmlFor="tc-tested" optional>
                      {t("testCases.testedAtLabel")}
                    </Label>
                    <DatePicker
                      id="tc-tested"
                      value={testedAt}
                      onChange={setTestedAt}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tc-actual" optional>
                    {t("testCases.actualResultLabel")}
                  </Label>
                  <Textarea
                    id="tc-actual"
                    value={actualResult}
                    onChange={(e) => setActualResult(e.target.value)}
                    placeholder={t("testCases.actualResultPlaceholder")}
                    rows={3}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tc-remarks" optional>
                    {t("testCases.remarksLabel")}
                  </Label>
                  <Textarea
                    id="tc-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder={t("testCases.remarksPlaceholder")}
                    rows={2}
                  />
                </div>
              </FormBlock>
            </div>

            <div className="space-y-5 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-5">
              <FormBlock
                title={t("testCases.sectionMeta")}
                hint={t("testCases.sectionMetaHint")}
              >
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <div className="space-y-1.5">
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
                  <div className="space-y-1.5">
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
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tc-issue" optional>
                    {t("testCases.issueIdLabel")}
                  </Label>
                  <IssueSearchSelect
                    id="tc-issue"
                    value={backlogItemId || issueId}
                    selectedTitle={issueTitle || null}
                    onChange={(_next, item) => {
                      const links = workLinksFromBacklogOption(
                        item ? { id: item.id, issueId: item.issueId } : null,
                      );
                      setBacklogItemId(links.backlogItemId ?? "");
                      setIssueId(links.issueId ?? "");
                      setIssueTitle(item ? `${item.code} ${item.title}` : "");
                    }}
                  />
                </div>
              </FormBlock>
            </div>
          </aside>
        </div>

        {error ? (
          <p className="text-sm text-[var(--danger)]" role="alert">
            {error}
          </p>
        ) : null}

        <div className="sticky bottom-0 z-10 -mx-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--panel)] px-3 py-3 sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6">
          <Button type="submit" className="w-full sm:w-auto" disabled={loading}>
            {loading ? t("common.creating") : t("testCases.submitCreate")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:w-auto"
            onClick={onCancel}
          >
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    </div>
  );
}
