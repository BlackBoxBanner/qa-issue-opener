import { prisma } from "@/lib/db";
import type { PrismaClient } from "@/generated/prisma/client";

export const WIPE_ACTIONS = [
  "qa_created",
  "open_issues",
  "chat",
  "everything",
] as const;

export type WipeAction = (typeof WIPE_ACTIONS)[number];

/** FK-safe order: children with Restrict first, then Ticket/BacklogItem, then Issue. */
export const WIPE_EVERYTHING_MODELS = [
  "notification",
  "message",
  "issueStatusHistory",
  "testCase",
  "task",
  "ticket",
  "backlogItem",
  "epic",
  "sprint",
  "release",
  "issue",
] as const;

export type WipeDeletedCounts = {
  issues: number;
  messages: number;
  notifications: number;
  statusHistory: number;
  tickets: number;
  backlogItems: number;
  tasks: number;
  sprints: number;
  releases: number;
  epics: number;
  testCases: number;
};

const EMPTY_COUNTS: WipeDeletedCounts = {
  issues: 0,
  messages: 0,
  notifications: 0,
  statusHistory: 0,
  tickets: 0,
  backlogItems: 0,
  tasks: 0,
  sprints: 0,
  releases: 0,
  epics: 0,
  testCases: 0,
};

export function openWorkWhere() {
  return {
    ticket: { status: "OPEN" as const },
    backlogItem: { status: { in: ["OPEN", "REOPENED"] as const } },
    issue: { status: "OPEN" as const },
  };
}

export function qaCreatedWhere() {
  return {
    ticket: { openedBy: { role: "QA" as const } },
    backlogItem: { createdBy: { role: "QA" as const } },
    issue: { createdBy: { role: "QA" as const } },
  };
}

type WipeDb = Pick<
  PrismaClient,
  | "notification"
  | "message"
  | "issueStatusHistory"
  | "testCase"
  | "task"
  | "ticket"
  | "backlogItem"
  | "epic"
  | "sprint"
  | "release"
  | "issue"
  | "issueCodeCounter"
>;

async function idsFor(
  db: WipeDb,
  model: "backlogItem",
  where: object,
): Promise<string[]> {
  const rows = await db[model].findMany({
    where,
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

async function wipeBacklogGraph(
  db: WipeDb,
  backlogWhere: object,
): Promise<Pick<WipeDeletedCounts, "tasks" | "backlogItems">> {
  const ids = await idsFor(db, "backlogItem", backlogWhere);
  if (ids.length === 0) {
    return { tasks: 0, backlogItems: 0 };
  }
  const tasks = await db.task.deleteMany({
    where: { backlogItemId: { in: ids } },
  });
  const backlogItems = await db.backlogItem.deleteMany({
    where: { id: { in: ids } },
  });
  return { tasks: tasks.count, backlogItems: backlogItems.count };
}

async function wipeEverything(db: WipeDb): Promise<WipeDeletedCounts> {
  const notifications = await db.notification.deleteMany({});
  const messages = await db.message.deleteMany({});
  const statusHistory = await db.issueStatusHistory.deleteMany({});
  const testCases = await db.testCase.deleteMany({});
  const tasks = await db.task.deleteMany({});
  const tickets = await db.ticket.deleteMany({});
  const backlogItems = await db.backlogItem.deleteMany({});
  const epics = await db.epic.deleteMany({});
  const sprints = await db.sprint.deleteMany({});
  const releases = await db.release.deleteMany({});
  const issues = await db.issue.deleteMany({});
  await db.issueCodeCounter.upsert({
    where: { id: 1 },
    create: { id: 1, nextSeq: 0 },
    update: { nextSeq: 0 },
  });
  return {
    issues: issues.count,
    messages: messages.count,
    notifications: notifications.count,
    statusHistory: statusHistory.count,
    tickets: tickets.count,
    backlogItems: backlogItems.count,
    tasks: tasks.count,
    sprints: sprints.count,
    releases: releases.count,
    epics: epics.count,
    testCases: testCases.count,
  };
}

export async function performWipe(
  action: WipeAction,
  db: WipeDb = prisma,
): Promise<WipeDeletedCounts> {
  if (action === "chat") {
    const result = await db.message.deleteMany({});
    return { ...EMPTY_COUNTS, messages: result.count };
  }

  if (action === "open_issues") {
    const open = openWorkWhere();
    const graph = await wipeBacklogGraph(db, open.backlogItem);
    const tickets = await db.ticket.deleteMany({ where: open.ticket });
    const issues = await db.issue.deleteMany({ where: open.issue });
    return {
      ...EMPTY_COUNTS,
      ...graph,
      tickets: tickets.count,
      issues: issues.count,
    };
  }

  if (action === "qa_created") {
    const qa = qaCreatedWhere();
    const graph = await wipeBacklogGraph(db, qa.backlogItem);
    const tickets = await db.ticket.deleteMany({ where: qa.ticket });
    const issues = await db.issue.deleteMany({ where: qa.issue });
    return {
      ...EMPTY_COUNTS,
      ...graph,
      tickets: tickets.count,
      issues: issues.count,
    };
  }

  return wipeEverything(db);
}
