"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/locale-provider";
import { mapApiError, roleLabel } from "@/i18n/labels";

export type ProjectSummaryItem = {
  id: string;
  key: string;
  name: string;
  description: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  counts: {
    tickets: number;
    openTickets: number;
    backlogItems: number;
    sprints: number;
    releases: number;
  };
  activeSprint: { id: string; name: string } | null;
  myMembership?: {
    role: string;
    customRoleName: string;
    visibleSections: string[];
  } | null;
};

export function ProjectsListClient({
  projects,
  canManage,
}: {
  projects: ProjectSummaryItem[];
  canManage: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProjectSummaryItem | null>(
    null,
  );

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          key: key.trim().toUpperCase(),
          description: description.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.projectKeyInUse"),
            t,
          ),
        );
        return;
      }
      toast.success(t("toasts.projectCreated"));
      setName("");
      setKey("");
      setDescription("");
      setShowCreate(false);
      router.refresh();
    } catch {
      setError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  async function onArchiveConfirm() {
    if (!archiveTarget) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${archiveTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ARCHIVED" }),
      });
      const data = await res.json().catch(() => ({}));
      setArchiveTarget(null);
      if (!res.ok) {
        setError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.projectNotFound"),
            t,
          ),
        );
        return;
      }
      toast.success(t("toasts.projectArchived"));
      router.refresh();
    } catch {
      setArchiveTarget(null);
      setError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  async function onRestore(project: ProjectSummaryItem) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ACTIVE" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.projectNotFound"),
            t,
          ),
        );
        return;
      }
      toast.success(t("toasts.projectUpdated"));
      router.refresh();
    } catch {
      setError(t("errors.updateFailed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("projects.title")}
        description={t("projects.subtitle")}
        actions={
          canManage ? (
            <Button
              type="button"
              onClick={() => {
                setError(null);
                setShowCreate((prev) => !prev);
              }}
            >
              {showCreate ? t("common.cancel") : t("projects.newProject")}
            </Button>
          ) : null
        }
      />

      {showCreate && canManage ? (
        <form
          onSubmit={onCreate}
          className="max-w-2xl space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="project-name" required>
                {t("projects.fieldName")}
              </Label>
              <Input
                id="project-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="project-key" required>
                {t("projects.fieldKey")}
              </Label>
              <Input
                id="project-key"
                value={key}
                onChange={(e) =>
                  setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                }
                required
                maxLength={10}
                placeholder="APP"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-description">
              {t("projects.fieldDescription")}
            </Label>
            <Textarea
              id="project-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={2000}
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? t("common.creating") : t("projects.saveProject")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setError(null);
                setShowCreate(false);
              }}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      ) : null}

      {error && !showCreate ? (
        <p role="alert" className="text-sm text-[var(--danger)]">
          {error}
        </p>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState
          title={canManage ? t("projects.empty") : t("projects.emptyMember")}
          description={canManage ? undefined : t("projects.emptyMemberHint")}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <div
              key={project.id}
              className="flex flex-col justify-between gap-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4 transition-colors hover:border-[var(--border-strong)]"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-flex items-center rounded-[var(--radius-chip)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--muted)]">
                      {project.key}
                    </span>
                    <h2 className="mt-1.5 truncate text-[15px] font-semibold text-[var(--ink)]">
                      <HoverPrefetchLink
                        href={`/projects/${project.id}`}
                        className="hover:text-[var(--primary)] hover:underline"
                      >
                        {project.name}
                      </HoverPrefetchLink>
                    </h2>
                  </div>
                  <Badge
                    className={
                      project.status === "ACTIVE"
                        ? "shrink-0 border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]"
                        : "shrink-0 border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                    }
                  >
                    {project.status === "ACTIVE"
                      ? t("projects.statusActive")
                      : t("projects.statusArchived")}
                  </Badge>
                </div>

                {project.description ? (
                  <p className="line-clamp-2 text-[12px] leading-snug text-[var(--muted)]">
                    {project.description}
                  </p>
                ) : null}

                {project.myMembership ? (
                  <div>
                    <Badge>
                      {project.myMembership.customRoleName.trim() ||
                        roleLabel(project.myMembership.role, t)}
                    </Badge>
                  </div>
                ) : null}
              </div>

              <div className="space-y-3 border-t border-[var(--border)] pt-3">
                <dl className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-2 py-1.5">
                    <dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
                      {t("nav.tickets")}
                    </dt>
                    <dd className="text-[14px] font-semibold tabular-nums text-[var(--ink)]">
                      {project.counts.openTickets}
                    </dd>
                  </div>
                  <div className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-2 py-1.5">
                    <dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
                      {t("nav.backlog")}
                    </dt>
                    <dd className="text-[14px] font-semibold tabular-nums text-[var(--ink)]">
                      {project.counts.backlogItems}
                    </dd>
                  </div>
                  <div className="rounded-[var(--radius-chip)] bg-[var(--surface)] px-2 py-1.5">
                    <dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
                      {t("nav.releases")}
                    </dt>
                    <dd className="text-[14px] font-semibold tabular-nums text-[var(--ink)]">
                      {project.counts.releases}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {project.activeSprint ? (
                    <HoverPrefetchLink
                      href={`/projects/${project.id}/board`}
                      className="truncate text-[12px] font-medium text-[var(--primary)] hover:underline"
                    >
                      {project.activeSprint.name}
                    </HoverPrefetchLink>
                  ) : (
                    <span className="text-[12px] text-[var(--muted)]">
                      {t("projects.noActiveSprint")}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    {canManage ? (
                      project.status === "ACTIVE" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() => setArchiveTarget(project)}
                        >
                          {t("projects.archive")}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() => onRestore(project)}
                        >
                          {t("projects.restore")}
                        </Button>
                      )
                    ) : null}
                    <HoverPrefetchLink
                      href={`/projects/${project.id}`}
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      {t("projects.openProject")}
                    </HoverPrefetchLink>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={t("projects.archiveConfirmTitle")}
        description={t("projects.archiveConfirmBody", {
          name: archiveTarget?.name ?? "",
        })}
        confirmLabel={t("projects.archive")}
        cancelLabel={t("common.cancel")}
        danger
        pending={pending}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        onConfirm={onArchiveConfirm}
      />
    </div>
  );
}
