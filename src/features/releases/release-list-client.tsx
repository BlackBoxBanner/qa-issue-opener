"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { ProjectSubNav } from "@/components/project-sub-nav";
import {
  ProjectSwitcher,
  type ProjectSwitcherOption,
} from "@/components/project-switcher";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { useT } from "@/i18n/locale-provider";
import { mapApiError } from "@/i18n/labels";
import { canPlanReleaseDate } from "@/lib/permissions";
import type { ReleaseStatus } from "@/lib/release-rules";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";
import type {
  ReleaseDefaults,
  ReleaseListItem,
  ReleaseProject,
} from "./release-types";

type StatusFilter = "all" | ReleaseStatus;

function hrefFor(projectId: string, status: StatusFilter) {
  if (status === "all") return `/projects/${projectId}/releases`;
  return `/projects/${projectId}/releases?status=${status}`;
}

export function ReleaseListClient({
  project,
  projects = [],
  releases,
  defaults,
  statusFilter,
  userRole,
}: {
  project: ReleaseProject;
  projects?: ProjectSwitcherOption[];
  releases: ReleaseListItem[];
  defaults: ReleaseDefaults;
  statusFilter: StatusFilter;
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const canManage = canPlanReleaseDate(userRole);
  const [name, setName] = useState("");
  const [releaseDate, setReleaseDate] = useState(defaults.releaseDate ?? "");
  const [showCreate, setShowCreate] = useState(false);
  const [pending, setPending] = useState(false);

  const filters: Array<{ key: StatusFilter; label: string }> = [
    { key: "all", label: t("releases.filterAll") },
    { key: "PLANNED", label: t("releaseStatus.PLANNED_label") },
    { key: "SHIPPED", label: t("releaseStatus.SHIPPED_label") },
    { key: "CANCELLED", label: t("releaseStatus.CANCELLED_label") },
  ];

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await fetch(`/api/projects/${project.id}/releases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(releaseDate ? { releaseDate } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      toast.error(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.failedToCreateRelease"),
          t,
        ),
      );
      return;
    }
    setName("");
    setShowCreate(false);
    toast.success(t("toasts.releaseCreated"));
    const createdId = data.release?.id as string | undefined;
    if (createdId) {
      router.push(`/releases/${createdId}`);
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={project.key}
        title={t("releases.title")}
        description={t("releases.subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ProjectSwitcher
              projects={projects}
              currentProjectId={project.id}
              section="releases"
            />
            {canManage ? (
              <Button
                type="button"
                size="sm"
                variant={showCreate ? "secondary" : "default"}
                onClick={() => setShowCreate((prev) => !prev)}
              >
                {showCreate ? t("common.cancel") : t("releases.create")}
              </Button>
            ) : null}
          </div>
        }
      />

      <ProjectSubNav projectId={project.id} active="releases" />

      <div className="flex flex-wrap gap-1 border-b border-[var(--border)]">
        {filters.map((item) => (
          <HoverPrefetchLink
            key={item.key}
            href={hrefFor(project.id, item.key)}
            className={cn(
              "border-b-2 px-2.5 py-2 text-[13px] transition-colors",
              statusFilter === item.key
                ? "border-[var(--primary)] font-medium text-[var(--primary)]"
                : "border-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]",
            )}
          >
            {item.label}
          </HoverPrefetchLink>
        ))}
      </div>

      {canManage && showCreate ? (
        <form
          onSubmit={onCreate}
          className="max-w-xl space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="release-name" optional>
              {t("releases.fieldName")}
            </Label>
            <Input
              id="release-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={defaults.name}
              maxLength={80}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="release-date">{t("releases.fieldDate")}</Label>
            <DatePicker
              id="release-date"
              value={releaseDate}
              onChange={setReleaseDate}
              clearable={false}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? t("common.creating") : t("releases.create")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setShowCreate(false)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      ) : null}

      {releases.length === 0 ? (
        <EmptyState
          title={t("releases.empty")}
          description={t("releases.emptyHint")}
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
          <table className="min-w-full text-left text-[13px]">
            <thead className="bg-[var(--surface)]">
              <tr className="border-b border-[var(--border)] text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <th className="px-4 py-2.5">{t("releases.colName")}</th>
                <th className="hidden px-3 py-2.5 sm:table-cell">
                  {t("releases.colDate")}
                </th>
                <th className="hidden px-3 py-2.5 md:table-cell">
                  {t("releases.colItems")}
                </th>
                <th className="px-4 py-2.5 text-right">
                  {t("releases.colStatus")}
                </th>
              </tr>
            </thead>
            <tbody>
              {releases.map((release) => (
                <tr
                  key={release.id}
                  className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--hover)]"
                >
                  <td className="px-3 py-2.5 sm:px-5 lg:px-6">
                    <HoverPrefetchLink
                      href={`/releases/${release.id}`}
                      className="font-medium text-[var(--ink)] hover:underline"
                    >
                      {release.name}
                    </HoverPrefetchLink>
                    <div className="mt-1 sm:hidden">
                      <StatusBadge status={release.status} kind="release" />
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 text-[var(--muted)] sm:table-cell">
                    {release.releaseDate ?? "—"}
                  </td>
                  <td className="hidden px-3 py-2.5 text-[var(--muted)] md:table-cell">
                    {t("releases.counts", {
                      items: release.itemCount,
                      tasks: release.taskCount,
                    })}
                  </td>
                  <td className="px-3 py-2.5 text-right sm:px-5 lg:px-6">
                    <StatusBadge status={release.status} kind="release" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
