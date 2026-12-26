"use client";

import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/locale-provider";
import { roleLabel } from "@/i18n/labels";
import type { WorkLogReportResult } from "@/lib/services/work-logs";
import { formatMinutesAsHours } from "@/lib/work-log-report";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/types";

const ALL = "__all__";
const ROLE_OPTIONS: AppRole[] = ["DEVELOPER", "QA", "PM", "ADMIN"];

function buildHref(filters: {
  from?: string;
  to?: string;
  projectId?: string;
  actorId?: string;
  role?: string;
  page?: number;
}): string {
  const q = new URLSearchParams();
  if (filters.from) q.set("from", filters.from);
  if (filters.to) q.set("to", filters.to);
  if (filters.projectId) q.set("project", filters.projectId);
  if (filters.actorId) q.set("actor", filters.actorId);
  if (filters.role) q.set("role", filters.role);
  if (filters.page && filters.page > 1) q.set("page", String(filters.page));
  const s = q.toString();
  return s ? `/work-log?${s}` : "/work-log";
}

export function WorkLogClient({
  report,
  currentUserId,
  filters,
}: {
  report: WorkLogReportResult;
  currentUserId: string;
  filters: {
    from: string;
    to: string;
    projectId: string;
    actorId: string;
    role: string;
  };
}) {
  const t = useT();
  const router = useRouter();

  const hasFilters = Boolean(
    filters.from ||
      filters.to ||
      filters.projectId ||
      filters.actorId ||
      filters.role,
  );
  const isMineOnly = filters.actorId === currentUserId;

  function apply(next: Partial<typeof filters>) {
    router.push(buildHref({ ...filters, ...next }));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("workLog.title")}
        description={t("workLog.subtitle")}
        actions={
          <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-0.5">
            <HoverPrefetchLink
              href={buildHref({ ...filters, actorId: "" })}
              className={cn(
                "rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-[12px] font-medium transition-colors",
                !isMineOnly
                  ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                  : "text-[var(--muted)] hover:text-[var(--ink)]",
              )}
            >
              {t("workLog.everyone")}
            </HoverPrefetchLink>
            <HoverPrefetchLink
              href={buildHref({ ...filters, actorId: currentUserId })}
              className={cn(
                "rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-[12px] font-medium transition-colors",
                isMineOnly
                  ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                  : "text-[var(--muted)] hover:text-[var(--ink)]",
              )}
            >
              {t("workLog.myTime")}
            </HoverPrefetchLink>
          </div>
        }
      />

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-end gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="w-[240px] space-y-1">
          <Label htmlFor="wl-date-range" className="text-[11px]">
            {t("workLog.fromDate")} – {t("workLog.toDate")}
          </Label>
          <DateRangePicker
            id="wl-date-range"
            start={filters.from}
            end={filters.to}
            onChange={({ start, end }) =>
              apply({ from: start, to: end })
            }
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="wl-project" className="text-[11px]">
            {t("tickets.project")}
          </Label>
          <Select
            value={filters.projectId || ALL}
            onValueChange={(v) =>
              apply({ projectId: v === ALL ? "" : v })
            }
          >
            <SelectTrigger
              id="wl-project"
              className="h-8 w-[170px] bg-[var(--panel)] text-[13px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("workLog.allProjects")}</SelectItem>
              {report.projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.key} · {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="wl-person" className="text-[11px]">
            {t("workLog.person")}
          </Label>
          <Select
            value={filters.actorId || ALL}
            onValueChange={(v) => apply({ actorId: v === ALL ? "" : v })}
          >
            <SelectTrigger
              id="wl-person"
              className="h-8 w-[170px] bg-[var(--panel)] text-[13px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("workLog.everyone")}</SelectItem>
              {report.users.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="wl-role" className="text-[11px]">
            {t("workLog.role")}
          </Label>
          <Select
            value={filters.role || ALL}
            onValueChange={(v) => apply({ role: v === ALL ? "" : v })}
          >
            <SelectTrigger
              id="wl-role"
              className="h-8 w-[140px] bg-[var(--panel)] text-[13px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("workLog.allRoles")}</SelectItem>
              {ROLE_OPTIONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {roleLabel(r, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasFilters ? (
          <HoverPrefetchLink
            href="/work-log"
            className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] px-2.5 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            {t("workLog.clear")}
          </HoverPrefetchLink>
        ) : null}
      </div>

      {/* Summary strip */}
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("workLog.totalTime")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {formatMinutesAsHours(report.totals.totalMinutes)}
          </dd>
          <dd className="text-[11px] tabular-nums text-[var(--muted)]">
            {report.totals.totalMinutes}m
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("workLog.myTime")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--primary)]">
            {formatMinutesAsHours(report.myTotalMinutes)}
          </dd>
          <dd className="text-[11px] tabular-nums text-[var(--muted)]">
            {report.myTotalMinutes}m
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            DEV
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {formatMinutesAsHours(report.totals.devMinutes)}
          </dd>
          <dd className="text-[11px] tabular-nums text-[var(--muted)]">
            {report.totals.devMinutes}m
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            QA
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {formatMinutesAsHours(report.totals.qaMinutes)}
          </dd>
          <dd className="text-[11px] tabular-nums text-[var(--muted)]">
            {report.totals.qaMinutes}m
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            PM
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {formatMinutesAsHours(report.totals.pmMinutes)}
          </dd>
          <dd className="text-[11px] tabular-nums text-[var(--muted)]">
            {report.totals.pmMinutes}m
          </dd>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
            {t("workLog.entriesCount")}
          </dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-[var(--ink)]">
            {report.totals.rounds}
          </dd>
        </div>
      </dl>

      {/* Totals by person */}
      <section className="space-y-2.5">
        <h2 className="text-[13px] font-semibold text-[var(--ink)]">
          {t("workLog.byPersonTitle")}
        </h2>
        {report.byPerson.length === 0 ? (
          <EmptyState title={t("workLog.empty")} />
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
            <table className="min-w-full text-left text-[13px]">
              <thead className="bg-[var(--surface)] text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="px-4 py-2.5">{t("workLog.person")}</th>
                  <th className="px-3 py-2.5">{t("workLog.role")}</th>
                  <th className="px-3 py-2.5 text-right">
                    {t("workLog.entriesCount")}
                  </th>
                  <th className="px-3 py-2.5 text-right">DEV</th>
                  <th className="px-3 py-2.5 text-right">QA</th>
                  <th className="px-3 py-2.5 text-right">PM</th>
                  <th className="px-4 py-2.5 text-right">
                    {t("workLog.totalTime")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.byPerson.map((person) => (
                  <tr
                    key={person.actorId}
                    className={cn(
                      "border-b border-[var(--border)] last:border-b-0",
                      person.actorId === currentUserId &&
                        "bg-[var(--primary-soft)]/30",
                    )}
                  >
                    <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                      <HoverPrefetchLink
                        href={buildHref({ ...filters, actorId: person.actorId })}
                        className="hover:text-[var(--primary)] hover:underline"
                      >
                        {person.actorName}
                      </HoverPrefetchLink>
                      {person.actorId === currentUserId ? (
                        <span className="ml-1.5 text-[11px] text-[var(--primary)]">
                          ({t("workLog.you")})
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--muted)]">
                      {roleLabel(person.actorRole as AppRole, t)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--muted)]">
                      {person.rounds}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {person.devMinutes > 0
                        ? formatMinutesAsHours(person.devMinutes)
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {person.qaMinutes > 0
                        ? formatMinutesAsHours(person.qaMinutes)
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {person.pmMinutes > 0
                        ? formatMinutesAsHours(person.pmMinutes)
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[var(--ink)]">
                      {formatMinutesAsHours(person.totalMinutes)}{" "}
                      <span className="text-[11px] font-normal text-[var(--muted)]">
                        ({person.totalMinutes}m)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detailed entries */}
      {report.logs.length > 0 ? (
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("workLog.entriesTitle")}
          </h2>
          <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
            <table className="min-w-full text-left text-[13px]">
              <thead className="bg-[var(--surface)] text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="px-4 py-2.5">{t("workLog.colDate")}</th>
                  <th className="px-3 py-2.5">{t("workLog.person")}</th>
                  <th className="px-3 py-2.5">{t("workLog.colAction")}</th>
                  <th className="px-3 py-2.5">{t("workLog.colTask")}</th>
                  <th className="hidden px-3 py-2.5 md:table-cell">
                    {t("workLog.colNote")}
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    {t("workLog.colDuration")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.logs.map((log) => (
                  <tr
                    key={log.id}
                    className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--hover)]"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs tabular-nums text-[var(--muted)]">
                      {log.createdAt.slice(0, 16).replace("T", " ")}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-medium text-[var(--ink)]">
                      {log.actorName}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                      <span className="mr-1 font-mono text-[var(--muted)]">
                        #{log.round}
                      </span>
                      {t(`tasks.workLogAction.${log.action}`)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs">
                      <HoverPrefetchLink
                        href={`/tasks/${log.taskId}`}
                        className="text-[var(--primary)] hover:underline"
                      >
                        {log.taskCode}
                      </HoverPrefetchLink>{" "}
                      <span className="text-[var(--muted)]">·</span>{" "}
                      <HoverPrefetchLink
                        href={`/backlog/${log.backlogItemId}`}
                        className="text-[var(--muted)] hover:text-[var(--ink)] hover:underline"
                      >
                        {log.backlogCode}
                      </HoverPrefetchLink>
                    </td>
                    <td className="hidden max-w-[18rem] truncate px-3 py-2.5 text-xs text-[var(--muted)] md:table-cell">
                      {log.note || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-[var(--ink)]">
                      {log.effortMinutes}m
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {report.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--muted)]">
              <span>
                {t("common.showingRangeOf", {
                  from: (report.page - 1) * report.pageSize + 1,
                  to: Math.min(
                    report.page * report.pageSize,
                    report.totalLogs,
                  ),
                  total: report.totalLogs,
                })}
              </span>
              <div className="flex items-center gap-2">
                {report.page > 1 ? (
                  <HoverPrefetchLink
                    href={buildHref({ ...filters, page: report.page - 1 })}
                    className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1 text-[var(--ink)] hover:bg-[var(--hover)]"
                  >
                    {t("common.previous")}
                  </HoverPrefetchLink>
                ) : (
                  <span className="rounded-[var(--radius-control)] border border-[var(--border)] px-2.5 py-1 opacity-50">
                    {t("common.previous")}
                  </span>
                )}
                <span className="tabular-nums">
                  {t("common.pageOf", {
                    page: report.page,
                    totalPages: report.totalPages,
                  })}
                </span>
                {report.page < report.totalPages ? (
                  <HoverPrefetchLink
                    href={buildHref({ ...filters, page: report.page + 1 })}
                    className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1 text-[var(--ink)] hover:bg-[var(--hover)]"
                  >
                    {t("common.next")}
                  </HoverPrefetchLink>
                ) : (
                  <span className="rounded-[var(--radius-control)] border border-[var(--border)] px-2.5 py-1 opacity-50">
                    {t("common.next")}
                  </span>
                )}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
