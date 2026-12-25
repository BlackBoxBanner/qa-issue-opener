"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { enUS, th } from "date-fns/locale";
import { ActionCountTile, BorderedGrid } from "@/components/action-count-tile";
import { PlanningBadge } from "@/components/planning-badge";
import { StatusBadge } from "@/components/status-badge";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { PageLoading } from "@/components/page-loading";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale, useT } from "@/i18n/locale-provider";
import { statusLabel } from "@/i18n/labels";
import type {
  ActiveSprintTaskRow,
  DeveloperMyWorkTaskRow,
  UnpulledSprintItemRow,
} from "@/lib/services/effort-reports";
import { Button } from "@/components/ui/button";
import { mapApiError } from "@/i18n/labels";
import { visibleTaskTitle } from "@/lib/create-task";
import { backlogPlanningState } from "@/lib/backlog-progress";
import { backlogStatusHref } from "@/lib/backlog-list-where";
import { ISSUE_STATUSES, type AppIssueStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type DashboardRecentIssue = {
  id: string;
  code: string;
  title: string;
  status: string;
  sprintId: string | null;
  sprintCompletedId: string | null;
  taskStatuses: string[];
  sprintName: string | null;
  updatedAt: string | Date;
  createdBy: { name: string };
  assignee: { name: string } | null;
};

const STATUS_ACCENT: Record<AppIssueStatus, string> = {
  OPEN: "var(--mark-open)",
  IN_PROGRESS: "var(--mark-progress)",
  DEPLOY_PENDING: "var(--mark-deploy)",
  READY_TO_SHIP: "var(--mark-ready)",
  SENT_BACK_TO_QA: "var(--mark-sent)",
  RESOLVED: "var(--mark-resolved)",
  CLOSED: "var(--mark-closed)",
  REOPENED: "var(--mark-reopened)",
};

export function DashboardLoadingFallback() {
  const t = useT();
  return <PageLoading label={t("dashboard.loading")} rows={4} />;
}

export function DashboardClient({
  statusCounts,
  total,
  openUnassigned,
  assignedToMe,
  createdByMe,
  overdueAssignedToMe,
  overdueWorkspace,
  recent,
  activeSprintTasks = [],
  unpulledSprintItems = [],
  developerMyWorkTasks = [],
  userRole,
}: {
  statusCounts: Record<string, number>;
  total: number;
  openUnassigned: number;
  assignedToMe: number;
  createdByMe: number;
  overdueAssignedToMe: number;
  overdueWorkspace: number;
  recent: DashboardRecentIssue[];
  activeSprintTasks?: ActiveSprintTaskRow[];
  unpulledSprintItems?: UnpulledSprintItemRow[];
  developerMyWorkTasks?: DeveloperMyWorkTaskRow[];
  userRole: string;
}) {
  const t = useT();
  const router = useRouter();
  const { locale } = useLocale();
  const dateLocale = locale === "th" ? th : enUS;
  const isQa = userRole === "QA";
  const isPm = userRole === "PM";
  const isDeveloper = userRole === "DEVELOPER";
  const showDevQueues = userRole === "DEVELOPER" || userRole === "ADMIN";
  const showSprintTasks = showDevQueues;

  async function pullBacklogItem(backlogItemId: string) {
    const res = await fetch(`/api/backlog-items/${backlogItemId}/tasks`, {
      method: "POST",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.failedToPull"),
          t,
        ),
      );
      return;
    }
    const taskId = data.task?.id as string | undefined;
    if (taskId) {
      toast.success(t("toasts.taskPulled"));
      router.push(`/tasks/${taskId}`);
      router.refresh();
    } else {
      router.refresh();
    }
  }
  const featured =
    openUnassigned > 0
      ? "unassigned"
      : isQa
        ? createdByMe > 0
          ? "mine"
          : null
        : !isPm && assignedToMe > 0
          ? "assigned"
          : null;

  const statusTiles = ISSUE_STATUSES.map((status) => ({
    key: status.value,
    label: statusLabel(status.value, t),
    value: statusCounts[status.value] ?? 0,
    href: backlogStatusHref(status.value),
    accentDot: STATUS_ACCENT[status.value],
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("dashboard.title")}
        description={t("dashboard.subtitle")}
        actions={
          isQa ? (
            <Link
              href="/tickets/new"
              prefetch
              className={cn(buttonVariants(), "w-full sm:w-auto")}
            >
              {t("dashboard.newTicket")}
            </Link>
          ) : null
        }
      />

      {showDevQueues ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <div>
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("dashboard.readyToPullTitle")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {t("dashboard.readyToPullHint")}
              </p>
            </div>
            <div className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
              {unpulledSprintItems.length === 0 ? (
                <p className="p-4 text-[13px] text-[var(--muted)]">
                  {t("dashboard.readyToPullEmpty")}
                </p>
              ) : (
                unpulledSprintItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--ink)]">
                        <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                          {item.code}
                        </span>
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--muted)]">
                        {item.sprint.name}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => void pullBacklogItem(item.id)}
                    >
                      {t("tasks.pull")}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </section>
          <section className="space-y-3">
            <div>
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("dashboard.myWorkTitle")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {t("dashboard.myWorkHint")}
              </p>
            </div>
            <div className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
              {developerMyWorkTasks.length === 0 ? (
                <p className="p-4 text-[13px] text-[var(--muted)]">
                  {t("dashboard.myWorkEmpty")}
                </p>
              ) : (
                developerMyWorkTasks.map((task) => (
                  <HoverPrefetchLink
                    key={task.id}
                    href={`/tasks/${task.id}`}
                    className="flex min-w-0 flex-col gap-2 border-b border-[var(--border)] px-4 py-3 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)] sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium text-[var(--ink)]">
                        <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                          {task.code}
                        </span>
                        {visibleTaskTitle(
                          task.title,
                          task.backlogItem.title,
                          t("tasks.entityLabel"),
                        )}
                      </p>
                      <p className="text-xs text-[var(--muted)]">
                        {t("tasks.parentBanner")}: {task.backlogItem.code}{" "}
                        {task.backlogItem.title} · {task.sprint.name} ·{" "}
                        {formatDistanceToNow(new Date(task.updatedAt), {
                          addSuffix: true,
                          locale: dateLocale,
                        })}
                      </p>
                    </div>
                    <StatusBadge status={task.status} kind="task" />
                  </HoverPrefetchLink>
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}

      {total === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.empty")}</CardTitle>
            {isQa ? (
              <div className="pt-3">
                <Link
                  href="/tickets/new"
                  prefetch
                  className={cn(buttonVariants())}
                >
                  {t("dashboard.newTicket")}
                </Link>
              </div>
            ) : (
              <p className="text-sm text-[var(--muted)]">
                {t("dashboard.nextActionsHint")}
              </p>
            )}
          </CardHeader>
        </Card>
      ) : (
        <section className="space-y-4">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("dashboard.nextActions")}
          </h2>
          <BorderedGrid columns={3}>
            <ActionCountTile
              label={t("dashboard.unassignedQueue")}
              value={openUnassigned}
              href="/backlog"
              hint={t("dashboard.unassignedHint")}
              featured={featured === "unassigned"}
              accentDot="var(--mark-reopened)"
            />
            {isQa ? (
              <ActionCountTile
                label={t("dashboard.myReports")}
                value={createdByMe}
                href="/tickets?scope=my"
                featured={featured === "mine"}
                accentDot="var(--mark-resolved)"
              />
            ) : isPm ? (
              <ActionCountTile
                label={t("dashboard.allIssues")}
                value={total}
                href="/backlog"
                hint={t("dashboard.allIssuesHint")}
                accentDot="var(--mark-progress)"
              />
            ) : isDeveloper ? (
              <ActionCountTile
                label={t("dashboard.viewBoard")}
                value={developerMyWorkTasks.length + unpulledSprintItems.length}
                href="/board"
                hint={t("dashboard.viewBoardHint")}
                accentDot="var(--mark-ready)"
              />
            ) : (
              <ActionCountTile
                label={t("dashboard.assignedToMe")}
                value={assignedToMe}
                href="/backlog"
                hint={t("dashboard.assignedHint")}
                featured={featured === "assigned"}
                accentDot="var(--mark-ready)"
              />
            )}
            {!isQa && !isPm && overdueAssignedToMe > 0 ? (
              <ActionCountTile
                label={t("dashboard.overdueAssigned")}
                value={overdueAssignedToMe}
                href="/backlog"
                hint={t("dashboard.overdueAssignedHint")}
                accentDot="var(--mark-reopened)"
              />
            ) : null}
            {isPm && overdueWorkspace > 0 ? (
              <ActionCountTile
                label={t("dashboard.overdueWorkspace")}
                value={overdueWorkspace}
                href="/backlog"
                hint={t("dashboard.overdueWorkspaceHint")}
                accentDot="var(--mark-reopened)"
              />
            ) : null}
            {!isDeveloper
              ? statusTiles.map((tile) => (
                  <ActionCountTile
                    key={tile.key}
                    label={tile.label}
                    value={tile.value}
                    href={tile.href}
                    quiet
                    accentDot={tile.accentDot}
                  />
                ))
              : null}
          </BorderedGrid>
        </section>
      )}

      {showSprintTasks ? (
        <section className="space-y-4">
          <div>
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              {t("dashboard.activeSprintTasks")}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              {t("dashboard.activeSprintTasksHint")}
            </p>
          </div>
          <div className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
            {activeSprintTasks.length === 0 ? (
              <p className="p-4 text-[13px] text-[var(--muted)]">
                {t("dashboard.activeSprintTasksEmpty")}
              </p>
            ) : (
              activeSprintTasks.map((task) => (
                <HoverPrefetchLink
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className="flex min-w-0 flex-col gap-2 border-b border-[var(--border)] px-4 py-3 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)] sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium text-[var(--ink)]">
                      <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                        {task.code}
                      </span>
                      {visibleTaskTitle(
                        task.title,
                        task.backlogItem.title,
                        t("tasks.entityLabel"),
                      )}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {t("tasks.parentBanner")}: {task.backlogItem.code}{" "}
                      {task.backlogItem.title} · {task.sprint.name} ·{" "}
                      {formatDistanceToNow(new Date(task.updatedAt), {
                        addSuffix: true,
                        locale: dateLocale,
                      })}
                    </p>
                  </div>
                  <div className="shrink-0 self-start sm:self-auto">
                    <StatusBadge status={task.status} kind="task" />
                  </div>
                </HoverPrefetchLink>
              ))
            )}
          </div>
        </section>
      ) : null}

      {total > 0 ? (
        <section className="space-y-4">
          <div>
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              {t("dashboard.recentTitle")}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              {t("dashboard.recentSubtitle")}
            </p>
          </div>
          <div className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
            {recent.length === 0 ? (
              <p className="p-4 text-[13px] text-[var(--muted)]">
                {t("dashboard.emptyQueue")}
              </p>
            ) : (
              recent.map((issue) => (
                <HoverPrefetchLink
                  key={issue.id}
                  href={`/backlog/${issue.id}`}
                  className="flex min-w-0 flex-col gap-2 border-b border-[var(--border)] px-4 py-3 transition-colors last:border-b-0 hover:bg-[var(--grid-hover)] sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium text-[var(--ink)]">
                      <span className="mr-1.5 font-mono text-xs text-[var(--muted)]">
                        {issue.code}
                      </span>
                      {issue.title}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {issue.createdBy.name}
                      {issue.assignee
                        ? ` → ${issue.assignee.name}`
                        : ` · ${t("common.unassigned")}`}{" "}
                      ·{" "}
                      {formatDistanceToNow(new Date(issue.updatedAt), {
                        addSuffix: true,
                        locale: dateLocale,
                      })}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 self-start sm:self-auto">
                    <StatusBadge status={issue.status} kind="issue" />
                    <PlanningBadge
                      state={backlogPlanningState({
                        sprintId: issue.sprintId,
                        sprintCompletedId: issue.sprintCompletedId,
                        taskStatuses: issue.taskStatuses ?? [],
                        status: issue.status,
                      })}
                      sprintName={issue.sprintName}
                    />
                  </div>
                </HoverPrefetchLink>
              ))
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
