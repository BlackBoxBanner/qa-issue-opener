/** Effort rollups by project, sprint, stage, role, and date (PMS-EFF-005, PMS-RPT-004). */

import type { AppRole } from "@/lib/types";
import { effortMinutesToHours } from "@/lib/ticket-workflow";

export const EFFORT_STAGE_VALUES = ["ack", "dev", "qa"] as const;
export type EffortStage = (typeof EFFORT_STAGE_VALUES)[number];

export type EffortTicketRow = {
  id: string;
  projectId: string;
  acknowledgementEffort: number | null;
  acknowledgedAt: Date | null;
  acknowledgedByRole?: AppRole | null;
  sprintId?: string | null;
  sprintCompletedId?: string | null;
  releaseId?: string | null;
};

export type EffortTaskRow = {
  id: string;
  projectId: string;
  sprintId: string | null;
  releaseId: string | null;
  ownerRole?: AppRole | null;
  developerEffort: number | null;
  qaEffort: number | null;
  completedAt: Date | null;
  updatedAt: Date;
};

export type EffortBacklogRow = {
  id: string;
  projectId: string;
  reportingEffort: number | null;
  createdAt: Date;
  createdByRole?: AppRole | null;
  sprintId: string | null;
  sprintCompletedId: string | null;
  releaseId: string | null;
};

export type EffortEvent = {
  stage: EffortStage;
  minutes: number;
  projectId: string;
  sprintId: string | null;
  releaseId: string | null;
  role: AppRole;
  occurredAt: Date | null;
  sourceId: string;
};

export type EffortFilter = {
  projectId?: string;
  sprintId?: string;
  releaseId?: string;
  /** Inclusive lower bound. */
  from?: Date;
  /** Exclusive upper bound. */
  to?: Date;
};

export type EffortBucket = {
  minutes: number;
  hours: number;
  count: number;
};

export type EffortAggregate = {
  totalMinutes: number;
  totalHours: number;
  byStage: Record<EffortStage, EffortBucket>;
  byRole: Record<string, EffortBucket>;
  byProject: Record<string, EffortBucket>;
  bySprint: Record<string, EffortBucket>;
};

export type QaTaskEffortRow = {
  taskId: string;
  minutes: number;
  hours: number;
};

export type QaEffortAggregate = {
  totalMinutes: number;
  totalHours: number;
  taskCount: number;
  tasks: QaTaskEffortRow[];
};

function emptyBucket(): EffortBucket {
  return { minutes: 0, hours: 0, count: 0 };
}

function emptyStages(): Record<EffortStage, EffortBucket> {
  return {
    ack: emptyBucket(),
    dev: emptyBucket(),
    qa: emptyBucket(),
  };
}

function addMinutes(bucket: EffortBucket, minutes: number) {
  bucket.minutes += minutes;
  bucket.count += 1;
  bucket.hours = effortMinutesToHours(bucket.minutes);
}

function linkedSprintId(row: {
  sprintId?: string | null;
  sprintCompletedId?: string | null;
}): string | null {
  return row.sprintId ?? row.sprintCompletedId ?? null;
}

function pushEvent(
  events: EffortEvent[],
  event: Omit<EffortEvent, "minutes"> & { minutes: number | null },
) {
  if (event.minutes == null || event.minutes <= 0) return;
  events.push({ ...event, minutes: event.minutes });
}

/** Map stored ticket/task effort minutes into dated stage events. */
export function effortEventsFromRows(input: {
  tickets: EffortTicketRow[];
  tasks: EffortTaskRow[];
  backlogItems?: EffortBacklogRow[];
}): EffortEvent[] {
  const events: EffortEvent[] = [];

  for (const ticket of input.tickets) {
    pushEvent(events, {
      stage: "ack",
      minutes: ticket.acknowledgementEffort,
      projectId: ticket.projectId,
      sprintId: linkedSprintId(ticket),
      releaseId: ticket.releaseId ?? null,
      role: ticket.acknowledgedByRole ?? "QA",
      occurredAt: ticket.acknowledgedAt,
      sourceId: ticket.id,
    });
  }

  for (const task of input.tasks) {
    const occurredAt = task.completedAt ?? task.updatedAt;
    pushEvent(events, {
      stage: "dev",
      minutes: task.developerEffort,
      projectId: task.projectId,
      sprintId: task.sprintId,
      releaseId: task.releaseId,
      role: task.ownerRole ?? "DEVELOPER",
      occurredAt,
      sourceId: task.id,
    });
    pushEvent(events, {
      stage: "qa",
      minutes: task.qaEffort,
      projectId: task.projectId,
      sprintId: task.sprintId,
      releaseId: task.releaseId,
      role: "QA",
      occurredAt,
      sourceId: task.id,
    });
  }

  for (const item of input.backlogItems ?? []) {
    pushEvent(events, {
      stage: "qa",
      minutes: item.reportingEffort,
      projectId: item.projectId,
      sprintId: linkedSprintId(item),
      releaseId: item.releaseId,
      role: item.createdByRole ?? "QA",
      occurredAt: item.createdAt,
      sourceId: item.id,
    });
  }

  return events;
}

function matchesFilter(event: EffortEvent, filter: EffortFilter = {}): boolean {
  if (filter.projectId && event.projectId !== filter.projectId) return false;
  if (filter.sprintId) {
    const sprintId = event.sprintId;
    if (sprintId !== filter.sprintId) return false;
  }
  if (filter.releaseId && event.releaseId !== filter.releaseId) return false;
  if (filter.from || filter.to) {
    if (!event.occurredAt) return false;
    const t = event.occurredAt.getTime();
    if (filter.from && t < filter.from.getTime()) return false;
    if (filter.to && t >= filter.to.getTime()) return false;
  }
  return true;
}

function bucketMapAdd(
  map: Record<string, EffortBucket>,
  key: string | null | undefined,
  minutes: number,
) {
  if (!key) return;
  if (!map[key]) map[key] = emptyBucket();
  addMinutes(map[key], minutes);
}

export function aggregateEffort(
  events: EffortEvent[],
  filter: EffortFilter = {},
): EffortAggregate {
  const byStage = emptyStages();
  const byRole: Record<string, EffortBucket> = {};
  const byProject: Record<string, EffortBucket> = {};
  const bySprint: Record<string, EffortBucket> = {};
  let totalMinutes = 0;

  for (const event of events) {
    if (!matchesFilter(event, filter)) continue;
    addMinutes(byStage[event.stage], event.minutes);
    bucketMapAdd(byRole, event.role, event.minutes);
    bucketMapAdd(byProject, event.projectId, event.minutes);
    bucketMapAdd(bySprint, event.sprintId, event.minutes);
    totalMinutes += event.minutes;
  }

  return {
    totalMinutes,
    totalHours: totalMinutes === 0 ? 0 : effortMinutesToHours(totalMinutes),
    byStage,
    byRole,
    byProject,
    bySprint,
  };
}

/** Task-level QA effort for `/report` (PMS-QA-006). */
export function qaEffortFromEvents(
  events: EffortEvent[],
  filter: EffortFilter = {},
): QaEffortAggregate {
  const byTask = new Map<string, number>();
  for (const event of events) {
    if (event.stage !== "qa") continue;
    if (!matchesFilter(event, filter)) continue;
    byTask.set(event.sourceId, (byTask.get(event.sourceId) ?? 0) + event.minutes);
  }
  const tasks: QaTaskEffortRow[] = [...byTask.entries()]
    .map(([taskId, minutes]) => ({
      taskId,
      minutes,
      hours: effortMinutesToHours(minutes),
    }))
    .sort((a, b) => b.minutes - a.minutes || a.taskId.localeCompare(b.taskId));
  const totalMinutes = tasks.reduce((sum, row) => sum + row.minutes, 0);
  return {
    totalMinutes,
    totalHours: totalMinutes === 0 ? 0 : effortMinutesToHours(totalMinutes),
    taskCount: tasks.length,
    tasks,
  };
}
