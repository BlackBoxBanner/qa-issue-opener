"use client";

import { useRouter } from "next/navigation";
import { ActionCountTile } from "@/components/action-count-tile";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { roleLabel } from "@/i18n/labels";
import { useT } from "@/i18n/locale-provider";
import {
  EFFORT_STAGE_VALUES,
  type EffortAggregate,
} from "@/lib/effort-aggregates";
import type { TicketIntakeMetrics } from "@/lib/ticket-intake-metrics";
import type {
  ReportFilterOption,
  SprintReportView,
} from "@/lib/services/effort-reports";
import { SprintReportPanel } from "@/features/sprints/sprint-report-panel";
import type { AppRole } from "@/lib/types";

const ALL = "__all__";

const STAGE_KEY: Record<(typeof EFFORT_STAGE_VALUES)[number], string> = {
  ack: "progress.stageAck",
  dev: "progress.stageDev",
  qa: "progress.stageQa",
};

function progressHref(input: {
  projectId: string;
  sprintId?: string | null;
  releaseId?: string | null;
  week?: string | null;
}) {
  const sp = new URLSearchParams();
  sp.set("project", input.projectId);
  if (input.sprintId) sp.set("sprint", input.sprintId);
  if (input.releaseId) sp.set("release", input.releaseId);
  if (input.week) sp.set("week", input.week);
  return `/progress?${sp.toString()}`;
}

export function ProgressFilters({
  projectId,
  sprintId,
  releaseId,
  week,
  projects,
  sprints,
  releases,
}: {
  projectId: string;
  sprintId: string | null;
  releaseId: string | null;
  week?: string | null;
  projects: ReportFilterOption[];
  sprints: ReportFilterOption[];
  releases: ReportFilterOption[];
}) {
  const t = useT();
  const router = useRouter();

  function go(next: {
    projectId?: string;
    sprintId?: string | null;
    releaseId?: string | null;
  }) {
    const nextProject = next.projectId ?? projectId;
    const projectChanged = nextProject !== projectId;
    router.push(
      progressHref({
        projectId: nextProject,
        sprintId: projectChanged ? null : (next.sprintId ?? sprintId),
        releaseId: projectChanged ? null : (next.releaseId ?? releaseId),
        week,
      }),
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="space-y-1.5">
        <Label htmlFor="progress-project">{t("progress.filterProject")}</Label>
        <Select value={projectId} onValueChange={(value) => go({ projectId: value })}>
          <SelectTrigger id="progress-project">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="progress-sprint">{t("progress.filterSprint")}</Label>
        <Select
          value={sprintId ?? ALL}
          onValueChange={(value) =>
            go({ sprintId: value === ALL ? null : value })
          }
        >
          <SelectTrigger id="progress-sprint">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("progress.filterAllSprints")}</SelectItem>
            {sprints.map((sprint) => (
              <SelectItem key={sprint.id} value={sprint.id}>
                {sprint.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="progress-release">{t("progress.filterRelease")}</Label>
        <Select
          value={releaseId ?? ALL}
          onValueChange={(value) =>
            go({ releaseId: value === ALL ? null : value })
          }
        >
          <SelectTrigger id="progress-release">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>
              {t("progress.filterAllReleases")}
            </SelectItem>
            {releases.map((release) => (
              <SelectItem key={release.id} value={release.id}>
                {release.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function EffortTables({ effort }: { effort: EffortAggregate }) {
  const t = useT();
  const empty = effort.totalMinutes === 0;
  const roleEntries = Object.entries(effort.byRole).sort(
    (a, b) => b[1].minutes - a[1].minutes || a[0].localeCompare(b[0]),
  );

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("progress.effortTitle")}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          {t("progress.effortSubtitle")}
        </p>
      </div>
      {empty ? (
        <p className="text-sm text-[var(--muted)]">{t("progress.effortEmpty")}</p>
      ) : (
        <>
          <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <ActionCountTile
              label={t("progress.effortTotal")}
              value={t("progress.effortMinutes", {
                minutes: effort.totalMinutes,
              })}
              quiet
            />
            {EFFORT_STAGE_VALUES.map((stage) => (
              <ActionCountTile
                key={stage}
                label={t(STAGE_KEY[stage])}
                value={t("progress.effortMinutes", {
                  minutes: effort.byStage[stage].minutes,
                })}
                hint={t("progress.effortCount", {
                  count: effort.byStage[stage].count,
                })}
                quiet
              />
            ))}
          </div>
          {roleEntries.length > 0 ? (
            <div>
              <h3 className="mb-1 text-[13px] font-semibold text-[var(--ink)]">
                {t("progress.byRole")}
              </h3>
              <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {roleEntries.map(([role, bucket]) => (
                  <ActionCountTile
                    key={role}
                    label={roleLabel(role as AppRole, t)}
                    value={t("progress.effortMinutes", {
                      minutes: bucket.minutes,
                    })}
                    hint={t("progress.effortCount", { count: bucket.count })}
                    quiet
                  />
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

export function TicketIntakeMetricsPanel({
  metrics,
}: {
  metrics: TicketIntakeMetrics;
}) {
  const t = useT();
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("progress.intakeMetrics.title")}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          {t("progress.intakeMetrics.subtitle")}
        </p>
      </div>
      <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:grid-cols-6">
        <ActionCountTile
          label={t("progress.intakeMetrics.open")}
          value={String(metrics.open)}
          quiet
        />
        <ActionCountTile
          label={t("progress.intakeMetrics.needsInfo")}
          value={String(metrics.needsInfo)}
          quiet
        />
        <ActionCountTile
          label={t("progress.intakeMetrics.acknowledging")}
          value={String(metrics.acknowledging)}
          quiet
        />
        <ActionCountTile
          label={t("progress.intakeMetrics.avgOpenAge")}
          value={`${metrics.avgOpenAgeDays}d`}
          quiet
        />
        <ActionCountTile
          label={t("progress.intakeMetrics.avgTimeToAck")}
          value={
            metrics.avgTimeToAckHours != null
              ? `${metrics.avgTimeToAckHours}h`
              : "—"
          }
          quiet
        />
        <ActionCountTile
          label={t("progress.intakeMetrics.avgAckEffort")}
          value={
            metrics.avgAckEffortHours != null
              ? t("progress.effortMinutes", {
                  minutes: Math.round(metrics.avgAckEffortHours * 60),
                })
              : "—"
          }
          quiet
        />
      </div>
      <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <ActionCountTile
          label={t("progress.intakeMetrics.over3d")}
          value={String(metrics.over3Days)}
          quiet
        />
        <ActionCountTile
          label={t("progress.intakeMetrics.over7d")}
          value={String(metrics.over7Days)}
          quiet
        />
        <ActionCountTile
          label={t("progress.intakeMetrics.over14d")}
          value={String(metrics.over14Days)}
          quiet
        />
      </div>
    </section>
  );
}

export function ProgressEffortSections({
  effort,
  sprintReport,
  intakeMetrics,
}: {
  effort: EffortAggregate;
  sprintReport: SprintReportView | null;
  intakeMetrics?: TicketIntakeMetrics | null;
}) {
  return (
    <>
      {intakeMetrics ? <TicketIntakeMetricsPanel metrics={intakeMetrics} /> : null}
      <EffortTables effort={effort} />
      {sprintReport ? <SprintReportPanel report={sprintReport} /> : null}
    </>
  );
}
