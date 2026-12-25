"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Bug, FileText, ImageIcon, Layers } from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChoiceTile, ChoiceTileGroup } from "@/components/ui/choice-tile";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { useT } from "@/i18n/locale-provider";
import { localizedIssueScopes, mapApiError } from "@/i18n/labels";
import {
  BUG_BACKLOG_MIN_LENGTHS,
  createBugBacklogFieldError,
} from "@/lib/create-issue-validation";
import { WORK_SEVERITY_VALUES, type WorkSeverity } from "@/lib/severity";
import { type AppIssueScope } from "@/lib/types";

export function NewIssueForm({
  projectId,
  mediaHint,
  requireMedia,
}: {
  projectId: string;
  mediaHint: string;
  requireMedia: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reproductionSteps, setReproductionSteps] = useState("");
  const [scope, setScope] = useState<AppIssueScope | "">("");
  const [severity, setSeverity] = useState<WorkSeverity | "">("");
  const [expectedResult, setExpectedResult] = useState("");
  const [actualResult, setActualResult] = useState("");
  const [findings, setFindings] = useState("");
  const [reportingEffortMinutes, setReportingEffortMinutes] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([""]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const scopes = localizedIssueScopes(t);
  const severities = WORK_SEVERITY_VALUES.map((value) => ({
    value,
    label: t(`severity.${value}_label`),
    description: t(`severity.${value}_description`),
  }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = cleanMediaUrls(mediaUrls);
    const reportingMinutes = Number.parseInt(reportingEffortMinutes, 10);
    const fieldError = createBugBacklogFieldError({
      scope,
      description,
      reproductionSteps,
      expectedResult,
      actualResult,
      severity,
      mediaCount: cleaned.length,
      requireMedia,
      reportingEffortMinutes: Number.isFinite(reportingMinutes)
        ? reportingMinutes
        : null,
      requireReportingEffort: true,
    });
    if (fieldError) {
      setError(t(`errors.${fieldError}`));
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/projects/${projectId}/backlog`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "BUG",
        title: title.trim(),
        description: description.trim(),
        reproductionSteps: reproductionSteps.trim(),
        expectedResult: expectedResult.trim(),
        actualResult: actualResult.trim(),
        findings: findings.trim(),
        scope,
        severity,
        mediaUrls: cleaned,
        reportingEffortMinutes: reportingMinutes,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.couldNotCreateBacklog"),
          t,
        ),
      );
      return;
    }
    const data = await res.json();
    const itemId = data.item?.id as string | undefined;
    if (!itemId) {
      setError(t("errors.couldNotCreateBacklog"));
      return;
    }
    toast.success(t("toasts.backlogCreated"));
    router.push(`/backlog/${itemId}`);
    router.refresh();
  }

  const reportingMinutesParsed = Number.parseInt(reportingEffortMinutes, 10);
  const canSubmit =
    scope &&
    severity &&
    Number.isInteger(reportingMinutesParsed) &&
    reportingMinutesParsed >= 1 &&
    title.trim().length >= 3 &&
    description.trim().length >= BUG_BACKLOG_MIN_LENGTHS.description &&
    reproductionSteps.trim().length >=
      BUG_BACKLOG_MIN_LENGTHS.reproductionSteps &&
    expectedResult.trim().length >= BUG_BACKLOG_MIN_LENGTHS.expectedResult &&
    actualResult.trim().length >= BUG_BACKLOG_MIN_LENGTHS.actualResult &&
    (!requireMedia || cleanMediaUrls(mediaUrls).length > 0);

  return (
    <div className="min-w-0 w-full max-w-none space-y-5">
      <PageHeader
        eyebrow={t("nav.newIssue")}
        title={t("issues.createTitle")}
        description={t("issues.createSubtitle", {
          mediaPolicy: requireMedia
            ? t("issues.mediaRequired")
            : t("issues.mediaOptional"),
        })}
      />

      <form
        onSubmit={onSubmit}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start"
      >
        <div className="space-y-5">
          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
              <Bug
                className="h-4 w-4 text-[var(--danger)]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("issues.scope")} & {t("issues.severity")}
              </h2>
            </div>
            <fieldset className="space-y-2">
              <legend className="inline-flex flex-wrap items-center gap-1.5 text-sm font-medium text-[var(--ink)]">
                <span>{t("issues.scope")}</span>
                <span className="text-[11px] font-medium text-[var(--danger)]">
                  {t("common.required")}
                </span>
              </legend>
              <p className="text-xs text-[var(--muted)]">
                {t("issues.scopeHint")}
              </p>
              <ChoiceTileGroup
                value={scope}
                onValueChange={(value) => setScope(value as AppIssueScope)}
                aria-label={t("issues.scope")}
              >
                {scopes.map((option) => (
                  <ChoiceTile
                    key={option.value}
                    value={option.value}
                    title={option.label}
                    description={option.description}
                  />
                ))}
              </ChoiceTileGroup>
            </fieldset>

            <fieldset className="space-y-2 border-t border-[var(--border)] pt-4">
              <legend className="inline-flex flex-wrap items-center gap-1.5 text-sm font-medium text-[var(--ink)]">
                <span>{t("issues.severity")}</span>
                <span className="text-[11px] font-medium text-[var(--danger)]">
                  {t("common.required")}
                </span>
              </legend>
              <p className="text-xs text-[var(--muted)]">
                {t("issues.severityFormHint")}
              </p>
              <ChoiceTileGroup
                value={severity}
                onValueChange={(value) => setSeverity(value as WorkSeverity)}
                aria-label={t("issues.severity")}
              >
                {severities.map((option) => (
                  <ChoiceTile
                    key={option.value}
                    value={option.value}
                    title={option.label}
                    description={option.description}
                  />
                ))}
              </ChoiceTileGroup>
            </fieldset>
          </section>

          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
              <FileText
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("issues.description")}
              </h2>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="title" required>
                {t("issues.titleLabel")}
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                minLength={3}
                placeholder={t("issues.titlePlaceholder")}
                className="text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description" required>
                {t("issues.description")}
              </Label>
              <p className="text-xs text-[var(--muted)]">
                {t("issues.createBugDescriptionHint")}
              </p>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                minLength={BUG_BACKLOG_MIN_LENGTHS.description}
                rows={3}
                placeholder={t("issues.createBugDescriptionPlaceholder")}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="expectedResult" required>
                  {t("issues.expectedResult")}
                </Label>
                <Textarea
                  id="expectedResult"
                  value={expectedResult}
                  onChange={(e) => setExpectedResult(e.target.value)}
                  required
                  minLength={BUG_BACKLOG_MIN_LENGTHS.expectedResult}
                  rows={3}
                  placeholder={t("issues.expectedResultPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="actualResult" required>
                  {t("issues.actualResult")}
                </Label>
                <Textarea
                  id="actualResult"
                  value={actualResult}
                  onChange={(e) => setActualResult(e.target.value)}
                  required
                  minLength={BUG_BACKLOG_MIN_LENGTHS.actualResult}
                  rows={3}
                  placeholder={t("issues.actualResultPlaceholder")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reproductionSteps" required>
                {t("issues.howToRecreate")}
              </Label>
              <p className="text-xs text-[var(--muted)]">
                {t("issues.howToRecreateHint")}
              </p>
              <Textarea
                id="reproductionSteps"
                value={reproductionSteps}
                onChange={(e) => setReproductionSteps(e.target.value)}
                required
                minLength={BUG_BACKLOG_MIN_LENGTHS.reproductionSteps}
                rows={5}
                placeholder={t("issues.howToRecreatePlaceholder")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="findings">{t("tickets.findings")}</Label>
              <p className="text-xs text-[var(--muted)]">
                {t("issues.findingsOptionalHint")}
              </p>
              <Textarea
                id="findings"
                value={findings}
                onChange={(e) => setFindings(e.target.value)}
                rows={3}
                placeholder={t("issues.findingsPlaceholder")}
              />
            </div>
          </section>

          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
              <ImageIcon
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("issues.mediaUrls")}
              </h2>
            </div>
            <MediaUrlsField
              urls={mediaUrls}
              onChange={setMediaUrls}
              required={requireMedia}
              hint={mediaHint}
            />
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4">
          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2.5">
              <Layers
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("issues.reportingEffortLabel")}
              </h2>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reportingEffort" required>
                {t("issues.reportingEffortLabel")}
              </Label>
              <p className="text-xs text-[var(--muted)]">
                {t("issues.reportingEffortHint")}
              </p>
              <Input
                id="reportingEffort"
                type="number"
                inputMode="numeric"
                min={1}
                max={10080}
                step={1}
                value={reportingEffortMinutes}
                onChange={(e) => setReportingEffortMinutes(e.target.value)}
                required
                placeholder={t("issues.reportingEffortPlaceholder")}
              />
            </div>
          </section>

          {error ? (
            <p className="text-[13px] text-[var(--danger)]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="space-y-2 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <Button
              type="submit"
              className="w-full"
              disabled={loading || !canSubmit}
            >
              {loading ? t("common.creating") : t("issues.submit")}
            </Button>
            <HoverPrefetchLink
              href={`/projects/${projectId}/backlog`}
              className={buttonVariants({
                variant: "secondary",
                className: "w-full",
              })}
            >
              {t("common.cancel")}
            </HoverPrefetchLink>
          </div>
        </aside>
      </form>
    </div>
  );
}
