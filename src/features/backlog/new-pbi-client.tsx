"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Layers,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  FormCardBody,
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
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/locale-provider";
import { localizedIssueScopes, mapApiError } from "@/i18n/labels";
import { STORY_POINT_VALUES } from "@/lib/backlog-rank";
import { WORK_SEVERITY_VALUES } from "@/lib/severity";
import { cn } from "@/lib/utils";
import type { AppIssueScope } from "@/lib/types";
import type { BacklogEpicRef, BacklogProject } from "./backlog-types";

const NONE = "__none__";

export type PbiRequirementOption = {
  id: string;
  funcReqId: string;
  title: string;
  pageModule: string;
  workItemType: string;
  linkedPbiCode: string | null;
};

export function NewPbiClient({
  project,
  epics,
  requirements = [],
  canManageEpics,
}: {
  project: BacklogProject;
  epics: BacklogEpicRef[];
  requirements?: PbiRequirementOption[];
  canManageEpics: boolean;
}) {
  const t = useT();
  const router = useRouter();

  const [epicList, setEpicList] = useState<BacklogEpicRef[]>(epics);
  const [reqList, setReqList] = useState<PbiRequirementOption[]>(requirements);
  const [selectedReqIds, setSelectedReqIds] = useState<string[]>([]);
  const [reqSearch, setReqSearch] = useState("");
  const [reqMode, setReqMode] = useState<"select" | "create">(
    requirements.length > 0 ? "select" : "create",
  );
  const [inlineReqId, setInlineReqId] = useState("");
  const [inlineReqType, setInlineReqType] = useState("Functional Requirement");
  const [inlineReqModule, setInlineReqModule] = useState("");
  const [inlineReqTitle, setInlineReqTitle] = useState("");
  const [inlineReqDesc, setInlineReqDesc] = useState("");
  const [reqPending, setReqPending] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [userStory, setUserStory] = useState("");
  const [functionalRequirements, setFunctionalRequirements] = useState("");
  const [acceptanceCriteria, setAcceptanceCriteria] = useState("");
  const [nonFunctionalRequirements, setNonFunctionalRequirements] =
    useState("");
  const [outOfScope, setOutOfScope] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([""]);
  const [scope, setScope] = useState<AppIssueScope | "">("");
  const [severity, setSeverity] = useState("");
  const [storyPoints, setStoryPoints] = useState("");
  const [effortMinutes, setEffortMinutes] = useState("");
  const [epicId, setEpicId] = useState("");

  const [inlineEpicOpen, setInlineEpicOpen] = useState(false);
  const [inlineEpicTitle, setInlineEpicTitle] = useState("");
  const [pending, setPending] = useState(false);
  const [epicPending, setEpicPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openEpics = useMemo(
    () => epicList.filter((ep) => ep.status !== "CLOSED"),
    [epicList],
  );

  const filteredReqs = useMemo(() => {
    const q = reqSearch.trim().toLowerCase();
    if (!q) return reqList;
    return reqList.filter(
      (r) =>
        r.funcReqId.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.pageModule.toLowerCase().includes(q),
    );
  }, [reqList, reqSearch]);

  const selectedReqs = useMemo(
    () => reqList.filter((r) => selectedReqIds.includes(r.id)),
    [reqList, selectedReqIds],
  );

  const backlogHref = `/projects/${project.id}/backlog`;

  function toggleRequirement(id: string) {
    setSelectedReqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function onCreateInlineRequirement() {
    const trimmedTitle = inlineReqTitle.trim();
    if (trimmedTitle.length < 2) return;
    setReqPending(true);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/functional-requirements`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            funcReqId: inlineReqId.trim() || undefined,
            workItemType: inlineReqType.trim() || "Functional Requirement",
            pageModule: inlineReqModule.trim(),
            title: trimmedTitle,
            description: inlineReqDesc.trim(),
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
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
      const created = data.requirement as
        | {
            id: string;
            funcReqId: string;
            title: string;
            pageModule: string;
            workItemType: string;
          }
        | undefined;
      if (created?.id) {
        const nextOpt: PbiRequirementOption = {
          id: created.id,
          funcReqId: created.funcReqId,
          title: created.title,
          pageModule: created.pageModule,
          workItemType: created.workItemType,
          linkedPbiCode: null,
        };
        setReqList((prev) => [nextOpt, ...prev]);
        setSelectedReqIds((prev) =>
          prev.includes(created.id) ? prev : [...prev, created.id],
        );
      }
      setInlineReqId("");
      setInlineReqType("Functional Requirement");
      setInlineReqModule("");
      setInlineReqTitle("");
      setInlineReqDesc("");
      setReqMode("select");
      toast.success(t("requirements.createdToast"));
    } catch {
      toast.error(t("errors.updateFailed"));
    } finally {
      setReqPending(false);
    }
  }

  async function onCreateInlineEpic() {
    const trimmed = inlineEpicTitle.trim();
    if (trimmed.length < 2) return;
    setEpicPending(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/epics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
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
      const created = data.epic as BacklogEpicRef | undefined;
      if (created?.id) {
        setEpicList((prev) =>
          prev.some((e) => e.id === created.id) ? prev : [...prev, created],
        );
        setEpicId(created.id);
      }
      setInlineEpicTitle("");
      setInlineEpicOpen(false);
      toast.success(t("toasts.epicCreated"));
    } catch {
      toast.error(t("errors.updateFailed"));
    } finally {
      setEpicPending(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) return;
    setPending(true);
    setError(null);
    const minutes = effortMinutes.trim();
    try {
      const res = await fetch(`/api/projects/${project.id}/backlog`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "PBI",
          title: title.trim(),
          description: description.trim() || undefined,
          userStory: userStory.trim() || undefined,
          functionalRequirements: functionalRequirements.trim() || undefined,
          acceptanceCriteria: acceptanceCriteria.trim() || undefined,
          nonFunctionalRequirements:
            nonFunctionalRequirements.trim() || undefined,
          outOfScope: outOfScope.trim() || undefined,
          storyPoints: storyPoints ? Number(storyPoints) : undefined,
          effortEstimateHours: minutes
            ? Number.parseInt(minutes, 10) / 60
            : undefined,
          severity: severity || undefined,
          scope: scope || undefined,
          mediaUrls: cleanMediaUrls(mediaUrls),
          epicId: epicId || undefined,
          linkedRequirementIds:
            selectedReqIds.length > 0 ? selectedReqIds : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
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
      toast.success(t("toasts.backlogUpdated"));
      const createdId =
        typeof data.item === "object" && data.item !== null
          ? (data.item as { id?: string }).id
          : undefined;
      if (createdId) {
        router.push(`/backlog/${createdId}`);
      } else {
        router.push(backlogHref);
      }
      router.refresh();
    } catch {
      setError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { href: backlogHref, label: t("nav.backlog") },
          { label: t("backlog.createPbiTitle") },
        ]}
      />
      <PageHeader
        eyebrow={`${project.key} · PBI`}
        title={t("backlog.createPbiTitle")}
        description={t("backlog.createPbiSubtitle")}
      />

      {error ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-[var(--radius-panel)] border border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,var(--panel))] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <form
        onSubmit={onSubmit}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start"
      >
        {/* Main content column */}
        <div className="space-y-5">
          {/* Card 1: Overview */}
          <section className={formCardClassName()}>
            <FormCardHeader
              stepLabel={t("tickets.acknowledgingStepLabel", { step: "1" })}
              title={t("backlog.pbiSectionOverview")}
              description={t("backlog.createPbiOverviewHint")}
            />
            <FormCardBody className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="pbi-title" required>
                  {t("backlog.fieldTitle")}
                </Label>
                <Input
                  id="pbi-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  maxLength={160}
                  className="text-[14px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pbi-description">
                  {t("backlog.fieldDescription")}
                </Label>
                <Textarea
                  id="pbi-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pbi-story">{t("tickets.userStory")}</Label>
                <Textarea
                  id="pbi-story"
                  value={userStory}
                  onChange={(e) => setUserStory(e.target.value)}
                  rows={3}
                />
              </div>
            </FormCardBody>
          </section>

          {/* Card 2: Connect Functional Requirements */}
          <section className={formCardClassName()}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex shrink-0 items-center rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                    {t("tickets.acknowledgingStepLabel", { step: "2" })}
                  </span>
                  <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                    {t("requirements.linkedSectionTitle")}
                  </h2>
                  {selectedReqIds.length > 0 ? (
                    <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                      {selectedReqIds.length}
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                  {t("backlog.createPbiRequirementsHint")}
                </p>
              </div>
              <div
                className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-0.5"
                role="tablist"
                aria-label={t("requirements.linkedSectionTitle")}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={reqMode === "select"}
                  onClick={() => setReqMode("select")}
                  className={cn(
                    "rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-[12px] font-medium transition-colors",
                    reqMode === "select"
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]",
                  )}
                >
                  {t("requirements.title")} ({reqList.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={reqMode === "create"}
                  onClick={() => setReqMode("create")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-[12px] font-medium transition-colors",
                    reqMode === "create"
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]",
                  )}
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  {t("requirements.newRequirement")}
                </button>
              </div>
            </div>

            <FormCardBody className="space-y-4">

            {/* Selected FR chips */}
            {selectedReqs.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedReqs.map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-2.5 py-1 text-[12px] text-[var(--primary)]"
                  >
                    <span className="font-mono font-semibold">
                      {r.funcReqId}
                    </span>
                    <span className="max-w-[14rem] truncate text-[var(--ink)]">
                      {r.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRequirement(r.id)}
                      aria-label={t("common.remove")}
                      className="rounded-full p-0.5 text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--danger)]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            {/* Create mode: inline FR form */}
            {reqMode === "create" ? (
              <div className="space-y-3 rounded-[var(--radius-panel)] border border-[var(--border-strong)] bg-[var(--surface)] p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="inline-fr-id">
                      {t("requirements.fieldFuncReqId")}
                    </Label>
                    <Input
                      id="inline-fr-id"
                      value={inlineReqId}
                      onChange={(e) => setInlineReqId(e.target.value)}
                      placeholder="FR-001"
                      className="bg-[var(--panel)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inline-fr-type">
                      {t("requirements.fieldWorkItemType")}
                    </Label>
                    <Input
                      id="inline-fr-type"
                      value={inlineReqType}
                      onChange={(e) => setInlineReqType(e.target.value)}
                      className="bg-[var(--panel)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inline-fr-module">
                      {t("requirements.fieldPageModule")}
                    </Label>
                    <Input
                      id="inline-fr-module"
                      value={inlineReqModule}
                      onChange={(e) => setInlineReqModule(e.target.value)}
                      className="bg-[var(--panel)]"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inline-fr-title" required>
                    {t("requirements.fieldTitle")}
                  </Label>
                  <Input
                    id="inline-fr-title"
                    value={inlineReqTitle}
                    onChange={(e) => setInlineReqTitle(e.target.value)}
                    className="bg-[var(--panel)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inline-fr-desc">
                    {t("requirements.fieldDescription")}
                  </Label>
                  <Textarea
                    id="inline-fr-desc"
                    value={inlineReqDesc}
                    onChange={(e) => setInlineReqDesc(e.target.value)}
                    rows={2}
                    className="bg-[var(--panel)]"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={reqPending || inlineReqTitle.trim().length < 2}
                    onClick={onCreateInlineRequirement}
                  >
                    {reqPending
                      ? t("common.creating")
                      : t("requirements.newRequirement")}
                  </Button>
                  {reqList.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setReqMode("select")}
                    >
                      {t("common.cancel")}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : reqList.length > 0 ? (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]"
                    aria-hidden="true"
                  />
                  <Input
                    value={reqSearch}
                    onChange={(e) => setReqSearch(e.target.value)}
                    placeholder={t("requirements.searchPlaceholder")}
                    aria-label={t("requirements.searchPlaceholder")}
                    className="pl-8"
                  />
                </div>
                <ul className="max-h-56 divide-y divide-[var(--border)] overflow-y-auto rounded-[var(--radius-control)] border border-[var(--border)]">
                  {filteredReqs.map((r) => {
                    const checked = selectedReqIds.includes(r.id);
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => toggleRequirement(r.id)}
                          aria-pressed={checked}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-[13px] transition-colors",
                            checked
                              ? "bg-[var(--primary-soft)]"
                              : "bg-[var(--panel)] hover:bg-[var(--hover)]",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-[var(--primary)]">
                                {r.funcReqId}
                              </span>
                              <span className="truncate font-medium text-[var(--ink)]">
                                {r.title}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                              {r.pageModule || r.workItemType}
                              {r.linkedPbiCode
                                ? ` · ${r.linkedPbiCode}`
                                : ""}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                              checked
                                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                                : "border-[var(--border-strong)] bg-[var(--panel)]",
                            )}
                            aria-hidden="true"
                          >
                            {checked ? <Check className="h-3 w-3" /> : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <p className="text-[13px] text-[var(--muted)]">
                {t("requirements.emptyFirst")}
              </p>
            )}
            </FormCardBody>
          </section>

          {/* Card 3: Specification */}
          <section className={formCardClassName()}>
            <FormCardHeader
              stepLabel={t("tickets.acknowledgingStepLabel", { step: "3" })}
              title={t("backlog.pbiSectionSpec")}
              description={t("backlog.createPbiSpecHint")}
            />
            <FormCardBody className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="pbi-fr">
                  {t("tickets.functionalRequirements")}
                </Label>
                <Textarea
                  id="pbi-fr"
                  value={functionalRequirements}
                  onChange={(e) => setFunctionalRequirements(e.target.value)}
                  rows={4}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pbi-ac">
                  {t("backlog.acceptanceCriteria")}
                </Label>
                <Textarea
                  id="pbi-ac"
                  value={acceptanceCriteria}
                  onChange={(e) => setAcceptanceCriteria(e.target.value)}
                  placeholder={t("backlog.acceptanceCriteriaPlaceholder")}
                  rows={4}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pbi-nfr">
                    {t("backlog.nonFunctionalRequirements")}
                  </Label>
                  <Textarea
                    id="pbi-nfr"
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
                  <Label htmlFor="pbi-oos">{t("backlog.outOfScope")}</Label>
                  <Textarea
                    id="pbi-oos"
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
            </FormCardBody>
          </section>
        </div>

        {/* Sticky sidebar column */}
        <aside className="space-y-4 lg:sticky lg:top-4">
          <section className={formCardClassName()}>
            <FormCardHeader
              icon={<Layers className="h-3.5 w-3.5" />}
              title={t("backlog.pbiSectionEstimate")}
              description={t("backlog.createPbiEstimateHint")}
            />
            <FormCardBody className="space-y-4 p-4">

            <div className="space-y-1.5">
              <Label htmlFor="pbi-scope">{t("issues.colScope")}</Label>
              <Select
                value={scope || NONE}
                onValueChange={(v) =>
                  setScope(v === NONE ? "" : (v as AppIssueScope))
                }
              >
                <SelectTrigger id="pbi-scope">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("backlog.noScope")}</SelectItem>
                  {localizedIssueScopes(t).map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pbi-severity">{t("tickets.severity")}</Label>
              <Select
                value={severity || NONE}
                onValueChange={(v) => setSeverity(v === NONE ? "" : v)}
              >
                <SelectTrigger id="pbi-severity">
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

            {/* Clickable Fibonacci story point chips */}
            <div className="space-y-1.5">
              <Label>{t("tickets.storyPoints")}</Label>
              <div className="flex flex-wrap gap-1.5">
                {STORY_POINT_VALUES.map((pts) => {
                  const active = storyPoints === String(pts);
                  return (
                    <button
                      key={pts}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setStoryPoints(active ? "" : String(pts))
                      }
                      className={cn(
                        "flex h-8 min-w-9 items-center justify-center rounded-[var(--radius-control)] border font-mono text-[12px] font-semibold transition-colors",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--hover)]",
                      )}
                    >
                      {pts}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pbi-effort">{t("tickets.effortEstimate")}</Label>
              <Input
                id="pbi-effort"
                type="number"
                min={1}
                max={10080}
                step={1}
                value={effortMinutes}
                onChange={(e) => setEffortMinutes(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pbi-epic">{t("backlog.epic")}</Label>
                {canManageEpics ? (
                  <button
                    type="button"
                    onClick={() => setInlineEpicOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--primary)] hover:underline"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {t("backlog.newEpicInline")}
                  </button>
                ) : null}
              </div>
              {inlineEpicOpen && canManageEpics ? (
                <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-2.5">
                  <Input
                    value={inlineEpicTitle}
                    onChange={(e) => setInlineEpicTitle(e.target.value)}
                    placeholder={t("backlog.epicTitlePlaceholder")}
                    maxLength={160}
                    aria-label={t("backlog.epicTitlePlaceholder")}
                    className="bg-[var(--panel)]"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={epicPending || inlineEpicTitle.trim().length < 2}
                      onClick={onCreateInlineEpic}
                    >
                      {t("backlog.addEpic")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setInlineEpicOpen(false);
                        setInlineEpicTitle("");
                      }}
                    >
                      {t("common.cancel")}
                    </Button>
                  </div>
                </div>
              ) : null}
              <Select
                value={epicId || NONE}
                onValueChange={(v) => setEpicId(v === NONE ? "" : v)}
              >
                <SelectTrigger id="pbi-epic">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("backlog.noEpic")}</SelectItem>
                  {openEpics.map((ep) => (
                    <SelectItem key={ep.id} value={ep.id}>
                      {ep.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            </FormCardBody>

            <div className="space-y-2 border-t border-[var(--border)] bg-[var(--surface)] p-4">
              <dl className="mb-1 flex items-center justify-between text-[12px] text-[var(--muted)]">
                <dt>{t("requirements.linkedSectionTitle")}</dt>
                <dd className="font-semibold tabular-nums text-[var(--ink)]">
                  {selectedReqIds.length}
                </dd>
              </dl>
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? t("common.creating") : t("backlog.newPbi")}
              </Button>
              <HoverPrefetchLink
                href={backlogHref}
                className={buttonVariants({
                  variant: "secondary",
                  className: "w-full",
                })}
              >
                {t("common.cancel")}
              </HoverPrefetchLink>
            </div>
          </section>
        </aside>
      </form>
    </div>
  );
}
