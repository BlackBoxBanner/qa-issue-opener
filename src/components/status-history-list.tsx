"use client";

import { format } from "date-fns";
import { useT } from "@/i18n/locale-provider";
import { statusLabel } from "@/i18n/labels";
import type { AppIssueStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type StatusHistoryItem = {
  id: string;
  fromStatus: AppIssueStatus | null;
  toStatus: AppIssueStatus;
  note: string | null;
  createdAt: string;
  changedBy: { id: string; name: string };
};

export function StatusHistoryList({ items }: { items: StatusHistoryItem[] }) {
  const t = useT();

  return (
    <section className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-raised)]">
      <div className="border-b border-[var(--border)] px-5 py-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {t("issues.activityTitle")}
        </h2>
        <p className="text-xs text-[var(--muted)]">
          {t("issues.activitySubtitle")}
        </p>
      </div>
      <ol className="relative space-y-0 px-5 py-4">
        {items.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            {t("issues.activityEmpty")}
          </p>
        ) : (
          items.map((h, index) => (
            <li key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "mt-1 h-2.5 w-2.5 rounded-full",
                    index === items.length - 1
                      ? "bg-[var(--primary)]"
                      : "bg-[var(--border-strong)]",
                  )}
                />
                {index < items.length - 1 ? (
                  <span className="mt-1 w-px flex-1 bg-[var(--border)]" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--ink)]">
                  {h.fromStatus
                    ? statusLabel(h.fromStatus, t)
                    : t("issues.activityCreated")}{" "}
                  → {statusLabel(h.toStatus, t)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {h.changedBy.name} ·{" "}
                  {format(new Date(h.createdAt), "MMM d, HH:mm")}
                  {h.note ? ` · ${h.note}` : ""}
                </p>
              </div>
            </li>
          ))
        )}
      </ol>
    </section>
  );
}
