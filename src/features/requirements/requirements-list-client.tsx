"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { ProjectSubNav } from "@/components/project-sub-nav";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { mapApiError } from "@/i18n/labels";
import type { TicketUserOption } from "@/lib/services/ticket-users";
import { cn } from "@/lib/utils";

const NONE = "__none__";

const AUDIENCE_VALUES = [
  "SYSTEM_ADMIN",
  "STORE_STAFF",
  "STORE_OWNER",
  "OTHER",
] as const;

const REACH_VALUES = [
  "ONE_PERSON_OR_STORE",
  "SMALL_GROUP",
  "LARGE_GROUP",
  "WIDE_OR_SYSTEM",
] as const;

const EMOTION_VALUES = ["CALM", "MILD_UPSET", "ANGRY", "CRITICAL"] as const;

export type FunctionalRequirementItem = {
  id: string;
  seq: number;
  funcReqId: string;
  workItemType: string;
  pageModule: string;
  title: string;
  description: string;
  requestById: string | null;
  recordById: string;
  affectedAudience: (typeof AUDIENCE_VALUES)[number] | null;
  affectedAudienceOther: string;
  affectedReach: (typeof REACH_VALUES)[number] | null;
  affectedEmotion: (typeof EMOTION_VALUES)[number] | null;
  screenshotUrls: string[];
  wireframeUrls: string[];
  backlogItemId: string | null;
  createdAt: string;
  updatedAt: string;
  requestBy: { id: string; name: string; username: string } | null;
  recordBy: { id: string; name: string; username: string };
  backlogItem: {
    id: string;
    code: string;
    title: string;
    kind: string;
    status: string;
  } | null;
};

export type PbiOption = {
  id: string;
  code: string;
  title: string;
  kind: string;
  status: string;
};

export function RequirementsListClient({
  project,
  requirements,
  pbis,
  users,
  currentUserId,
  canManage,
}: {
  project: { id: string; key: string; name: string; status: string };
  requirements: FunctionalRequirementItem[];
  pbis: PbiOption[];
  users: TicketUserOption[];
  currentUserId: string;
  canManage: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "linked" | "unlinked">("all");
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FunctionalRequirementItem | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] =
    useState<FunctionalRequirementItem | null>(null);

  // Form fields (matching PM's 14 columns + PBI link)
  const [funcReqId, setFuncReqId] = useState("");
  const [workItemType, setWorkItemType] = useState("Functional Requirement");
  const [pageModule, setPageModule] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requestById, setRequestById] = useState("");
  const [recordById, setRecordById] = useState(currentUserId);
  const [affectedAudience, setAffectedAudience] = useState("");
  const [affectedAudienceOther, setAffectedAudienceOther] = useState("");
  const [affectedReach, setAffectedReach] = useState("");
  const [affectedEmotion, setAffectedEmotion] = useState("");
  const [screenshotUrls, setScreenshotUrls] = useState<string[]>([""]);
  const [wireframeUrls, setWireframeUrls] = useState<string[]>([""]);
  const [backlogItemId, setBacklogItemId] = useState("");

  function openCreate() {
    setEditing(null);
    setFormError(null);
    setFuncReqId("");
    setWorkItemType("Functional Requirement");
    setPageModule("");
    setTitle("");
    setDescription("");
    setRequestById("");
    setRecordById(currentUserId);
    setAffectedAudience("");
    setAffectedAudienceOther("");
    setAffectedReach("");
    setAffectedEmotion("");
    setScreenshotUrls([""]);
    setWireframeUrls([""]);
    setBacklogItemId("");
    setDialogOpen(true);
  }

  function openEdit(row: FunctionalRequirementItem) {
    setEditing(row);
    setFormError(null);
    setFuncReqId(row.funcReqId);
    setWorkItemType(row.workItemType);
    setPageModule(row.pageModule);
    setTitle(row.title);
    setDescription(row.description);
    setRequestById(row.requestById ?? "");
    setRecordById(row.recordById);
    setAffectedAudience(row.affectedAudience ?? "");
    setAffectedAudienceOther(row.affectedAudienceOther);
    setAffectedReach(row.affectedReach ?? "");
    setAffectedEmotion(row.affectedEmotion ?? "");
    setScreenshotUrls(
      row.screenshotUrls.length > 0 ? row.screenshotUrls : [""],
    );
    setWireframeUrls(row.wireframeUrls.length > 0 ? row.wireframeUrls : [""]);
    setBacklogItemId(row.backlogItemId ?? "");
    setDialogOpen(true);
  }

  const summary = useMemo(() => {
    const linked = requirements.filter((r) => Boolean(r.backlogItemId)).length;
    return {
      total: requirements.length,
      linked,
      unlinked: requirements.length - linked,
    };
  }, [requirements]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requirements.filter((r) => {
      if (filter === "linked" && !r.backlogItemId) return false;
      if (filter === "unlinked" && r.backlogItemId) return false;
      if (!q) return true;
      return (
        r.funcReqId.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.pageModule.toLowerCase().includes(q) ||
        (r.backlogItem?.code.toLowerCase().includes(q) ?? false)
      );
    });
  }, [requirements, filter, search]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) return;
    setPending(true);
    setFormError(null);
    const payload = {
      funcReqId: funcReqId.trim() || undefined,
      workItemType: workItemType.trim() || "Functional Requirement",
      pageModule: pageModule.trim(),
      title: title.trim(),
      description: description.trim(),
      requestById: requestById || null,
      recordById: recordById || undefined,
      affectedAudience: affectedAudience || null,
      affectedAudienceOther:
        affectedAudience === "OTHER" ? affectedAudienceOther.trim() : "",
      affectedReach: affectedReach || null,
      affectedEmotion: affectedEmotion || null,
      screenshotUrls: cleanMediaUrls(screenshotUrls),
      wireframeUrls: cleanMediaUrls(wireframeUrls),
      backlogItemId: backlogItemId || null,
    };

    try {
      const res = await fetch(
        editing
          ? `/api/functional-requirements/${editing.id}`
          : `/api/projects/${project.id}/functional-requirements`,
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.updateFailed"),
            t,
          ),
        );
        return;
      }
      toast.success(
        editing ? t("requirements.updatedToast") : t("requirements.createdToast"),
      );
      setDialogOpen(false);
      router.refresh();
    } catch {
      setFormError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  async function onConfirmDelete() {
    if (!deleteTarget) return;
    setPending(true);
    try {
      const res = await fetch(
        `/api/functional-requirements/${deleteTarget.id}`,
        { method: "DELETE" },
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
      toast.success(t("requirements.deletedToast"));
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast.error(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { href: `/projects/${project.id}`, label: project.key },
          { label: t("requirements.title") },
        ]}
      />
      <PageHeader
        eyebrow={project.key}
        title={t("requirements.title")}
        description={t("requirements.subtitle")}
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t("requirements.newRequirement")}
            </Button>
          ) : null
        }
      />

      <ProjectSubNav projectId={project.id} active="requirements" />

      {/* Summary strip */}
      <dl className="grid grid-cols-3 gap-2.5">
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("requirements.summaryTotal")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {summary.total}
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("requirements.summaryLinked")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--primary)]">
            {summary.linked}
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("requirements.summaryUnlinked")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--muted)]">
            {summary.unlinked}
          </dd>
        </div>
      </dl>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
        <div
          className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-0.5"
          role="tablist"
        >
          {(["all", "linked", "unlinked"] as const).map((key) => {
            const active = filter === key;
            const label =
              key === "all"
                ? t("requirements.filterAll")
                : key === "linked"
                  ? t("requirements.filterLinked")
                  : t("requirements.filterUnlinked");
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(key)}
                className={cn(
                  "rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-[12px] font-medium transition-colors",
                  active
                    ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("requirements.searchPlaceholder")}
            aria-label={t("requirements.searchPlaceholder")}
            className="h-8 w-[240px] bg-[var(--panel)] pl-8 text-[13px]"
          />
        </div>
      </div>

      {/* Requirements table */}
      {filtered.length === 0 ? (
        <EmptyState
          title={
            requirements.length === 0
              ? t("requirements.emptyFirst")
              : t("requirements.empty")
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
          <table className="min-w-full text-left text-[13px]">
            <caption className="sr-only">{t("requirements.title")}</caption>
            <thead className="bg-[var(--surface)]">
              <tr className="border-b border-[var(--border)] text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                  {t("requirements.colNo")}
                </th>
                <th scope="col" className="px-3 py-2.5 whitespace-nowrap">
                  {t("requirements.colId")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 whitespace-nowrap lg:table-cell"
                >
                  {t("requirements.colModule")}
                </th>
                <th scope="col" className="px-3 py-2.5">
                  {t("requirements.colTitle")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 whitespace-nowrap md:table-cell"
                >
                  {t("requirements.colRequestBy")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 whitespace-nowrap xl:table-cell"
                >
                  {t("requirements.colAffected")}
                </th>
                <th scope="col" className="px-3 py-2.5 whitespace-nowrap">
                  {t("requirements.colLinkedPbi")}
                </th>
                {canManage ? (
                  <th scope="col" className="px-4 py-2.5 text-right">
                    <span className="sr-only">{t("admin.colAction")}</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[var(--border)] transition-colors last:border-b-0 hover:bg-[var(--hover)]"
                >
                  <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--muted)]">
                    {row.seq}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12px] font-medium whitespace-nowrap text-[var(--ink)]">
                    {row.funcReqId}
                  </td>
                  <td className="hidden px-3 py-2.5 text-[12px] text-[var(--muted)] lg:table-cell">
                    {row.pageModule || "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-[var(--ink)]">
                      {row.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      <span>{row.workItemType}</span>
                      <span>· {row.createdAt.slice(0, 10)}</span>
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 text-[12px] text-[var(--muted)] md:table-cell">
                    {row.requestBy?.name ?? "—"}
                  </td>
                  <td className="hidden px-3 py-2.5 text-[12px] text-[var(--muted)] xl:table-cell">
                    {row.affectedAudience
                      ? t(`tickets.affectedAudience.${row.affectedAudience}_label`)
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {row.backlogItem ? (
                      <HoverPrefetchLink
                        href={`/backlog/${row.backlogItem.id}`}
                        className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--primary)] hover:underline"
                      >
                        <Link2 className="h-3 w-3" aria-hidden="true" />
                        {row.backlogItem.code}
                      </HoverPrefetchLink>
                    ) : (
                      <Badge className="text-[11px] text-[var(--muted)]">
                        {t("requirements.noPbi")}
                      </Badge>
                    )}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label={t("requirements.editRequirement")}
                          onClick={() => openEdit(row)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-[var(--muted)] hover:text-[var(--danger)]"
                          aria-label={t("common.delete")}
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Dialog */}
      {canManage ? (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="flex max-h-[90dvh] w-[min(48rem,calc(100vw-2rem))] flex-col overflow-hidden p-0">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <DialogTitle>
                {editing
                  ? t("requirements.editRequirement")
                  : t("requirements.newRequirement")}
              </DialogTitle>
              <DialogDescription>
                {t("requirements.dialogSubtitle")}
              </DialogDescription>
            </div>
            <form
              onSubmit={onSubmit}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                <fieldset className="space-y-3">
                  <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("requirements.sectionIdentity")}
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-id">
                        {t("requirements.fieldFuncReqId")}
                      </Label>
                      <Input
                        id="fr-id"
                        value={funcReqId}
                        onChange={(e) => setFuncReqId(e.target.value)}
                        placeholder="FR-001"
                        maxLength={60}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-type">
                        {t("requirements.fieldWorkItemType")}
                      </Label>
                      <Input
                        id="fr-type"
                        value={workItemType}
                        onChange={(e) => setWorkItemType(e.target.value)}
                        maxLength={80}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-module">
                        {t("requirements.fieldPageModule")}
                      </Label>
                      <Input
                        id="fr-module"
                        value={pageModule}
                        onChange={(e) => setPageModule(e.target.value)}
                        maxLength={160}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fr-title" required>
                      {t("requirements.fieldTitle")}
                    </Label>
                    <Input
                      id="fr-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      minLength={2}
                      maxLength={200}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fr-desc">
                      {t("requirements.fieldDescription")}
                    </Label>
                    <Textarea
                      id="fr-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                    />
                  </div>
                </fieldset>

                <fieldset className="space-y-3 border-t border-[var(--border)] pt-4">
                  <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("requirements.sectionPeople")}
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-req-by">
                        {t("requirements.fieldRequestBy")}
                      </Label>
                      <Select
                        value={requestById || NONE}
                        onValueChange={(v) =>
                          setRequestById(v === NONE ? "" : v)
                        }
                      >
                        <SelectTrigger id="fr-req-by">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            {t("requirements.noneSelected")}
                          </SelectItem>
                          {users.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-rec-by">
                        {t("requirements.fieldRecordBy")}
                      </Label>
                      <Select
                        value={recordById}
                        onValueChange={setRecordById}
                      >
                        <SelectTrigger id="fr-rec-by">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {users.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-audience">
                        {t("tickets.fields.affectedAudience")}
                      </Label>
                      <Select
                        value={affectedAudience || NONE}
                        onValueChange={(v) =>
                          setAffectedAudience(v === NONE ? "" : v)
                        }
                      >
                        <SelectTrigger id="fr-audience">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            {t("requirements.noneSelected")}
                          </SelectItem>
                          {AUDIENCE_VALUES.map((v) => (
                            <SelectItem key={v} value={v}>
                              {t(`tickets.affectedAudience.${v}_label`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-reach">
                        {t("tickets.fields.affectedReach")}
                      </Label>
                      <Select
                        value={affectedReach || NONE}
                        onValueChange={(v) =>
                          setAffectedReach(v === NONE ? "" : v)
                        }
                      >
                        <SelectTrigger id="fr-reach">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            {t("requirements.noneSelected")}
                          </SelectItem>
                          {REACH_VALUES.map((v) => (
                            <SelectItem key={v} value={v}>
                              {t(`tickets.affectedReach.${v}_label`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fr-emotion">
                        {t("tickets.fields.affectedEmotion")}
                      </Label>
                      <Select
                        value={affectedEmotion || NONE}
                        onValueChange={(v) =>
                          setAffectedEmotion(v === NONE ? "" : v)
                        }
                      >
                        <SelectTrigger id="fr-emotion">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            {t("requirements.noneSelected")}
                          </SelectItem>
                          {EMOTION_VALUES.map((v) => (
                            <SelectItem key={v} value={v}>
                              {t(`tickets.affectedEmotion.${v}_label`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {affectedAudience === "OTHER" ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="fr-audience-other">
                          {t("tickets.fields.affectedAudienceOther")}
                        </Label>
                        <Input
                          id="fr-audience-other"
                          value={affectedAudienceOther}
                          onChange={(e) =>
                            setAffectedAudienceOther(e.target.value)
                          }
                          maxLength={200}
                        />
                      </div>
                    ) : null}
                  </div>
                </fieldset>

                <fieldset className="space-y-3 border-t border-[var(--border)] pt-4">
                  <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {t("requirements.sectionLinks")}
                  </legend>
                  <div className="space-y-1.5">
                    <Label htmlFor="fr-pbi">
                      {t("requirements.fieldLinkedPbi")}
                    </Label>
                    <Select
                      value={backlogItemId || NONE}
                      onValueChange={(v) =>
                        setBacklogItemId(v === NONE ? "" : v)
                      }
                    >
                      <SelectTrigger id="fr-pbi">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>
                          {t("requirements.noPbi")}
                        </SelectItem>
                        {pbis.map((pbi) => (
                          <SelectItem key={pbi.id} value={pbi.id}>
                            {pbi.code} · {pbi.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <MediaUrlsField
                    urls={screenshotUrls}
                    onChange={setScreenshotUrls}
                    label={t("requirements.fieldScreenshots")}
                    showPolicyHints={false}
                  />
                  <MediaUrlsField
                    urls={wireframeUrls}
                    onChange={setWireframeUrls}
                    label={t("requirements.fieldWireframes")}
                    showPolicyHints={false}
                  />
                </fieldset>

                {formError ? (
                  <p role="alert" className="text-[13px] text-[var(--danger)]">
                    {formError}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => setDialogOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" size="sm" disabled={pending}>
                  {pending
                    ? t("common.saving")
                    : editing
                      ? t("common.save")
                      : t("requirements.newRequirement")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t("requirements.deleteTitle")}
        description={t("requirements.deleteBody", {
          id: deleteTarget?.funcReqId ?? "",
          title: deleteTarget?.title ?? "",
        })}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        danger
        pending={pending}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        onConfirm={onConfirmDelete}
      />
    </div>
  );
}
