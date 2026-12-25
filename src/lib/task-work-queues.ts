/** Role inbox filters for sprint tasks (unit-tested; DB loaders live in services). */

import type { TaskStatus } from "@/lib/pull-task";

export const QA_INBOX_STATUS: TaskStatus = "IN_QA";

export const DEVELOPER_MY_WORK_STATUSES: readonly TaskStatus[] = [
  "TODO",
  "IN_PROGRESS",
  "FAILED_QA",
];

export function isTaskInQaInbox(status: string): boolean {
  return status === QA_INBOX_STATUS;
}

export function isDeveloperMyWorkStatus(status: string): status is TaskStatus {
  return (DEVELOPER_MY_WORK_STATUSES as readonly string[]).includes(status);
}

/** Unpulled = in sprint but no active task row for that backlog item. */
export function isUnpulledSprintItem(
  backlogItemId: string,
  activeTaskBacklogItemIds: ReadonlySet<string> | ReadonlyArray<string>,
): boolean {
  const active =
    activeTaskBacklogItemIds instanceof Set
      ? activeTaskBacklogItemIds
      : new Set(activeTaskBacklogItemIds);
  return !active.has(backlogItemId);
}