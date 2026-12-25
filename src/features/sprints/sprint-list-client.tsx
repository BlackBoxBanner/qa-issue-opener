"use client";

import { useMemo, useState, type FormEvent } from "react";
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
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { useT } from "@/i18n/locale-provider";
import { mapApiError } from "@/i18n/labels";
import { canPlanSprint } from "@/lib/permissions";
import { snapSprintHorizon } from "@/lib/sprint-schedule";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";
import type {
  SprintCadence,
  SprintDefaults,
  SprintListItem,
  SprintProject,
} from "./sprint-types";
import type { SprintState } from "@/lib/sprint-rules";

type StateFilter = "all" | SprintState;

function hrefFor(projectId: string, state: StateFilter) {
  if (state === "all") return `/projects/${projectId}/sprints`;
  return `/projects/${projectId}/sprints?state=${state}`;
}

function addCalendarDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function SprintListClient({
  project,
  projects = [],
  sprints,
  cadence,
  defaults,
  stateFilter,
  userRole,
}: {
  project: SprintProject;
  projects?: ProjectSwitcherOption[];
  sprints: SprintListItem[];
  cadence: SprintCadence | null;
  defaults: SprintDefaults;
  stateFilter: StateFilter;
  userRole: AppRole;
}) {
  const t = useT();
  const router = useRouter();
  const canPlan = canPlanSprint(userRole);
  const seed = cadence ?? defaults;
  const [startNumber, setStartNumber] = useState(String(seed.startNumber));
  const [startDate, setStartDate] = useState(seed.startDate ?? "");
  const [endDate, setEndDate] = useState(
    seed.horizonEndDate ?? seed.endDate ?? "",
  );
  const [repeatEveryDays, setRepeatEveryDays] = useState(
    String(seed.repeatEveryDays),
  );
  const [showCadence, setShowCadence] = useState(false);
  const [pending, setPending] = useState(false);
  const repeatDays = Number(repeatEveryDays);
  const rangeLengthDays =
    Number.isInteger(repeatDays) && repeatDays >= 1 && repeatDays <= 366
      ? repeatDays
      : 14;

  function applyHorizon(nextStart: string, nextEnd: string, lengthDays: number) {
    const snapped = snapSprintHorizon(nextStart, nextEnd, lengthDays);
    if (!snapped) {
      setStartDate(nextStart);
      setEndDate(nextEnd);
      return;
    }
    setStartDate(snapped.start);
    setEndDate(snapped.end);
  }

  const filters: Array<{ key: StateFilter; label: string }> = [
    { key: "all", label: t("sprints.filterAll") },
    { key: "PLANNED", label: t("sprintStatus.PLANNED_label") },
    { key: "ACTIVE", label: t("sprintStatus.ACTIVE_label") },
    { key: "CLOSED", label: t("sprintStatus.CLOSED_label") },
  ];

  const preview = useMemo(() => {
    const number = Number(startNumber);
    const repeat = Number(repeatEveryDays);
    const snapped =
      startDate && endDate
        ? snapSprintHorizon(startDate, endDate, repeat)
        : null;
    if (
      !Number.isInteger(number) ||
      number < 1 ||
      !snapped ||
      !Number.isInteger(repeat) ||
      repeat < 1
    ) {
      return null;
    }
    return {
      current: {
        number,
        start: snapped.start,
        end: snapped.firstSprintEnd,
      },
      last: {
        number: number + snapped.sprintCount - 1,
        start: addCalendarDays(
          snapped.start,
          (snapped.sprintCount - 1) * repeat,
        ),
        end: snapped.end,
      },
      count: snapped.sprintCount,
    };
  }, [startNumber, startDate, endDate, repeatEveryDays]);

  async function onSaveCadence(e: FormEvent) {
    e.preventDefault();
    if (!startDate || !endDate) return;
    setPending(true);
    const res = await fetch(`/api/projects/${project.id}/sprint-cadence`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startNumber: Number(startNumber),
        startDate,
        endDate,
        repeatEveryDays: Number(repeatEveryDays),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      toast.error(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.failedToSaveSprintCadence"),
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.sprintCadenceSaved"));
    setShowCadence(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={project.key}
        title={t("sprints.title")}
        description={t("sprints.subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ProjectSwitcher
              projects={projects}
              currentProjectId={project.id}
              section="sprints"
            />
            {canPlan ? (
              <Button
                type="button"
                size="sm"
                variant={showCadence ? "secondary" : "default"}
                onClick={() => setShowCadence((prev) => !prev)}
              >
                {showCadence
                  ? t("common.cancel")
                  : t("sprints.configureCadence")}
              </Button>
            ) : null}
          </div>
        }
      />

      <ProjectSubNav projectId={project.id} active="sprints" />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)]">
        <div className="flex flex-wrap gap-1">
          {filters.map((item) => (
            <HoverPrefetchLink
              key={item.key}
              href={hrefFor(project.id, item.key)}
              className={cn(
                "border-b-2 px-2.5 py-2 text-[13px] transition-colors",
                stateFilter === item.key
                  ? "border-[var(--primary)] font-medium text-[var(--primary)]"
                  : "border-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]",
              )}
            >
              {item.label}
            </HoverPrefetchLink>
          ))}
        </div>
        {cadence ? (
          <p className="pb-1.5 text-[12px] text-[var(--muted)]">
            {t("sprints.cadenceActive", {
              number: cadence.startNumber,
              start: cadence.startDate ?? "—",
              end: cadence.endDate ?? "—",
              days: cadence.repeatEveryDays,
            })}
          </p>
        ) : null}
      </div>

      {canPlan && showCadence ? (
        <form
          onSubmit={onSaveCadence}
          className="max-w-xl space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <p className="text-[12px] text-[var(--muted)]">
            {cadence
              ? t("sprints.cadenceActive", {
                  number: cadence.startNumber,
                  start: cadence.startDate ?? "—",
                  end: cadence.endDate ?? "—",
                  days: cadence.repeatEveryDays,
                })
              : t("sprints.cadenceHint")}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sprint-start-number" required>
                {t("sprints.fieldStartNumber")}
              </Label>
              <Input
                id="sprint-start-number"
                type="number"
                min={1}
                max={10000}
                value={startNumber}
                onChange={(e) => setStartNumber(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sprint-repeat-days" required>
                {t("sprints.fieldRepeatEvery")}
              </Label>
              <Input
                id="sprint-repeat-days"
                type="number"
                min={1}
                max={366}
                value={repeatEveryDays}
                onChange={(e) => {
                  const next = e.target.value;
                  setRepeatEveryDays(next);
                  const nextRepeat = Number(next);
                  if (
                    startDate &&
                    endDate &&
                    Number.isInteger(nextRepeat) &&
                    nextRepeat >= 1 &&
                    nextRepeat <= 366
                  ) {
                    applyHorizon(startDate, endDate, nextRepeat);
                  }
                }}
                required
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sprint-date-range" required>
                {t("sprints.fieldDateRange")}
              </Label>
              <DateRangePicker
                id="sprint-date-range"
                start={startDate}
                end={endDate}
                defaultLengthDays={rangeLengthDays}
                onChange={(next) => {
                  applyHorizon(next.start, next.end, rangeLengthDays);
                }}
              />
            </div>
          </div>
          {preview ? (
            <p className="text-[12px] text-[var(--muted)]">
              {t("sprints.cadencePreview", {
                count: preview.count,
                number: preview.current.number,
                start: preview.current.start,
                end: preview.current.end,
                lastNumber: preview.last.number,
                lastStart: preview.last.start,
                lastEnd: preview.last.end,
              })}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("sprints.saveCadence")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setShowCadence(false)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      ) : null}

      {sprints.length === 0 ? (
        <EmptyState
          title={t("sprints.empty")}
          description={t("sprints.emptyHint")}
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
          <table className="min-w-full text-left text-[13px]">
            <thead className="bg-[var(--surface)]">
              <tr className="border-b border-[var(--border)] text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <th className="px-4 py-2.5">{t("sprints.colName")}</th>
                <th className="hidden px-3 py-2.5 sm:table-cell">
                  {t("sprints.colDates")}
                </th>
                <th className="hidden px-3 py-2.5 md:table-cell">
                  {t("sprints.colItems")}
                </th>
                <th className="px-4 py-2.5 text-right">
                  {t("sprints.colState")}
                </th>
              </tr>
            </thead>
            <tbody>
              {sprints.map((sprint) => (
                <tr
                  key={sprint.id}
                  className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--hover)]"
                >
                  <td className="px-3 py-2.5 sm:px-5 lg:px-6">
                    <HoverPrefetchLink
                      href={`/sprints/${sprint.id}`}
                      className="font-medium text-[var(--ink)] hover:underline"
                    >
                      {sprint.name}
                    </HoverPrefetchLink>
                    {sprint.goal ? (
                      <p className="mt-0.5 line-clamp-1 text-[12px] text-[var(--muted)]">
                        {sprint.goal}
                      </p>
                    ) : null}
                    <div className="mt-1 sm:hidden">
                      <StatusBadge status={sprint.state} kind="sprint" />
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 text-[var(--muted)] sm:table-cell">
                    {sprint.startDate} → {sprint.endDate}
                  </td>
                  <td className="hidden px-3 py-2.5 text-[var(--muted)] md:table-cell">
                    {sprint.itemCount}
                  </td>
                  <td className="px-3 py-2.5 text-right sm:px-5 lg:px-6">
                    <StatusBadge status={sprint.state} kind="sprint" />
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
