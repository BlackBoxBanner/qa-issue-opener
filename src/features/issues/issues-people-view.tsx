"use client";

import Link from "next/link";
import { AssigneeOption } from "@/components/assignee-badge";
import { StatusBadge } from "@/components/status-badge";
import { useT } from "@/i18n/locale-provider";
import { buildAssigneeLanes } from "@/lib/issue-timeline";
import type { IssuesListIssue } from "./issues-list-client";

export function IssuesPeopleView({ issues }: { issues: IssuesListIssue[] }) {
  const t = useT();
  const lanes = buildAssigneeLanes(issues, t("common.unassigned"));

  return (
    <div className="space-y-6 p-3 sm:p-5">
      {lanes.map((lane) => (
        <section key={lane.assigneeId ?? "__unassigned"}>
          <div className="mb-2 flex items-center gap-2">
            <AssigneeOption
              name={lane.assigneeName}
              unassigned={lane.assigneeId == null}
            />
            <span className="text-xs text-[var(--muted)]">
              {t("issues.peopleIssueCount", { count: lane.issues.length })}
            </span>
          </div>
          <div className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 [-webkit-overflow-scrolling:touch]">
            {lane.issues.map((issue) => (
              <Link
                key={issue.id}
                href={`/issues/${issue.id}`}
                prefetch
                className="flex w-[min(16rem,85vw)] shrink-0 snap-start flex-col gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] p-3 transition-colors hover:bg-[var(--hover)] sm:w-[min(16rem,70vw)]"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] text-[var(--muted)]">
                    {issue.code}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm font-medium text-[var(--ink)]">
                    {issue.title}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={issue.status} />
                  <span className="text-xs text-[var(--muted)]">
                    {issue.dueDate
                      ? t("issues.dueDate") + ": " + issue.dueDate
                      : t("issues.dueDateUnset")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
