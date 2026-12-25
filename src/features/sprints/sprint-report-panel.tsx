"use client";

import { ActionCountTile } from "@/components/action-count-tile";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useT } from "@/i18n/locale-provider";
import type { SprintReportView } from "@/lib/services/effort-reports";

export function SprintReportPanel({
  report,
}: {
  report: SprintReportView;
}) {
  const t = useT();
  const maxRemaining = Math.max(
    report.committedPoints,
    ...report.burndown.map((row) =>
      Math.max(row.idealRemaining, row.actualRemaining),
    ),
    1,
  );

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("progress.sprintReportTitle")}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          {report.name}
          {report.startDate && report.endDate
            ? ` · ${t("sprints.datesRange", {
                start: report.startDate,
                end: report.endDate,
              })}`
            : ""}
        </p>
      </div>
      <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <ActionCountTile
          label={t("progress.committedPoints")}
          value={report.committedPoints}
          quiet
        />
        <ActionCountTile
          label={t("progress.donePoints")}
          value={report.donePoints}
          quiet
        />
        <ActionCountTile
          label={t("progress.remainingPoints")}
          value={report.remainingPoints}
          quiet
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("progress.burndownTitle")}</CardTitle>
          <CardDescription>{t("progress.burndownHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          {report.burndown.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              {t("progress.burndownEmpty")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[24rem] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[12px] text-[var(--muted)]">
                    <th className="py-1.5 pr-3 font-medium">
                      {t("progress.burndownDate")}
                    </th>
                    <th className="py-1.5 pr-3 font-medium tabular-nums">
                      {t("progress.burndownIdeal")}
                    </th>
                    <th className="py-1.5 font-medium tabular-nums">
                      {t("progress.burndownActual")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.burndown.map((row) => (
                    <tr
                      key={row.date}
                      className="border-b border-[var(--border)] last:border-b-0"
                    >
                      <td className="py-1.5 pr-3 font-mono text-[12px] text-[var(--muted)]">
                        {row.date}
                      </td>
                      <td className="py-1.5 pr-3 tabular-nums text-[var(--ink)]">
                        {row.idealRemaining}
                      </td>
                      <td className="py-1.5">
                        <div className="flex items-center gap-2">
                          <span className="w-8 tabular-nums text-[var(--ink)]">
                            {row.actualRemaining}
                          </span>
                          <div className="h-1 min-w-[4rem] flex-1 overflow-hidden rounded-full bg-[var(--surface)]">
                            <div
                              className="h-full rounded-full bg-[var(--primary)]"
                              style={{
                                width: `${Math.max(
                                  (row.actualRemaining / maxRemaining) * 100,
                                  row.actualRemaining ? 4 : 0,
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
