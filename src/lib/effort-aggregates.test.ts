import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aggregateEffort,
  effortEventsFromRows,
  qaEffortFromEvents,
  type EffortEvent,
  type EffortTaskRow,
  type EffortTicketRow,
} from "./effort-aggregates";

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date("2025-12-09T03:00:00.000Z"); // Tue 10:00 Bangkok
const T1 = new Date(T0.getTime() + 2 * DAY);
const T2 = new Date(T0.getTime() + 5 * DAY);

const tickets: EffortTicketRow[] = [
  {
    id: "tkt_ack_pm",
    projectId: "prj_a",
    acknowledgementEffort: 60,
    acknowledgedAt: T0,
    acknowledgedByRole: "PM",
    sprintId: "spr_1",
    sprintCompletedId: null,
    releaseId: "rel_1",
  },
  {
    id: "tkt_ack_qa",
    projectId: "prj_a",
    acknowledgementEffort: 30,
    acknowledgedAt: T1,
    acknowledgedByRole: "QA",
    sprintId: "spr_1",
    sprintCompletedId: null,
    releaseId: null,
  },
  {
    id: "tkt_other_project",
    projectId: "prj_b",
    acknowledgementEffort: 120,
    acknowledgedAt: T0,
    acknowledgedByRole: "DEVELOPER",
    sprintId: "spr_2",
    sprintCompletedId: null,
    releaseId: "rel_2",
  },
  {
    id: "tkt_no_effort",
    projectId: "prj_a",
    acknowledgementEffort: null,
    acknowledgedAt: null,
    acknowledgedByRole: null,
    sprintId: "spr_1",
    sprintCompletedId: null,
    releaseId: null,
  },
];

const tasks: EffortTaskRow[] = [
  {
    id: "tsk_1",
    projectId: "prj_a",
    sprintId: "spr_1",
    releaseId: "rel_1",
    ownerRole: "DEVELOPER",
    developerEffort: 180,
    qaEffort: 90,
    completedAt: T2,
    updatedAt: T2,
  },
  {
    id: "tsk_fail_qa",
    projectId: "prj_a",
    sprintId: "spr_1",
    releaseId: null,
    ownerRole: "DEVELOPER",
    developerEffort: 45,
    qaEffort: 15,
    completedAt: null,
    updatedAt: T1,
  },
  {
    id: "tsk_other_sprint",
    projectId: "prj_a",
    sprintId: "spr_9",
    releaseId: "rel_1",
    ownerRole: "ADMIN",
    developerEffort: 60,
    qaEffort: null,
    completedAt: T2,
    updatedAt: T2,
  },
];

function minutesOf(events: EffortEvent[], stage: EffortEvent["stage"]) {
  return events
    .filter((event) => event.stage === stage)
    .reduce((sum, event) => sum + event.minutes, 0);
}

describe("effortEventsFromRows (PMS-EFF-001–003, PMS-RPT-004)", () => {
  it("emits ack, dev, and QA events and skips null effort", () => {
    const events = effortEventsFromRows({ tickets, tasks });
    assert.equal(minutesOf(events, "ack"), 60 + 30 + 120);
    assert.equal(minutesOf(events, "dev"), 180 + 45 + 60);
    assert.equal(minutesOf(events, "qa"), 90 + 15);
    assert.equal(
      events.some((event) => event.sourceId === "tkt_no_effort"),
      false,
    );
  });

  it("attributes ack to the acknowledger role, dev to owner, QA to QA", () => {
    const events = effortEventsFromRows({ tickets, tasks });
    const ackPm = events.find((event) => event.sourceId === "tkt_ack_pm");
    const dev = events.find(
      (event) => event.sourceId === "tsk_1" && event.stage === "dev",
    );
    const qa = events.find(
      (event) => event.sourceId === "tsk_1" && event.stage === "qa",
    );
    assert.equal(ackPm?.role, "PM");
    assert.equal(dev?.role, "DEVELOPER");
    assert.equal(qa?.role, "QA");
  });

  it("includes backlog reporting effort as QA stage events", () => {
    const events = effortEventsFromRows({
      tickets: [],
      tasks: [],
      backlogItems: [
        {
          id: "bl_1",
          projectId: "prj_a",
          reportingEffort: 40,
          createdAt: T0,
          createdByRole: "QA",
          sprintId: null,
          sprintCompletedId: null,
          releaseId: null,
        },
      ],
    });
    assert.equal(minutesOf(events, "qa"), 40);
    assert.equal(events[0]?.role, "QA");
  });

  it("uses updatedAt when QA effort has no completedAt (fail path)", () => {
    const events = effortEventsFromRows({ tickets, tasks });
    const failQa = events.find(
      (event) => event.sourceId === "tsk_fail_qa" && event.stage === "qa",
    );
    assert.equal(failQa?.occurredAt?.toISOString(), T1.toISOString());
  });
});

describe("aggregateEffort (PMS-EFF-005)", () => {
  const events = effortEventsFromRows({ tickets, tasks });

  it("sums minutes and hours by stage with one-decimal hours", () => {
    const report = aggregateEffort(events);
    assert.equal(report.byStage.ack.minutes, 210);
    assert.equal(report.byStage.ack.hours, 3.5);
    assert.equal(report.byStage.dev.minutes, 285);
    assert.equal(report.byStage.dev.hours, 4.8);
    assert.equal(report.byStage.qa.minutes, 105);
    assert.equal(report.byStage.qa.hours, 1.8);
    assert.equal(report.totalMinutes, 210 + 285 + 105);
    assert.equal(report.totalHours, 10);
    assert.equal(report.byStage.ack.count, 3);
    assert.equal(report.byStage.dev.count, 3);
    assert.equal(report.byStage.qa.count, 2);
  });

  it("filters by project", () => {
    const report = aggregateEffort(events, { projectId: "prj_a" });
    assert.equal(report.byStage.ack.minutes, 90);
    assert.equal(report.byProject.prj_b, undefined);
    assert.equal(report.byProject.prj_a?.minutes, 90 + 180 + 45 + 90 + 15 + 60);
  });

  it("filters by sprint (ack via linked item, tasks via sprintId)", () => {
    const report = aggregateEffort(events, { sprintId: "spr_1" });
    assert.equal(report.byStage.ack.minutes, 90);
    assert.equal(report.byStage.dev.minutes, 225);
    assert.equal(report.byStage.qa.minutes, 105);
    assert.equal(report.bySprint.spr_9, undefined);
  });

  it("filters by release", () => {
    const report = aggregateEffort(events, { releaseId: "rel_1" });
    assert.equal(report.byStage.ack.minutes, 60);
    assert.equal(report.byStage.dev.minutes, 240);
    assert.equal(report.byStage.qa.minutes, 90);
  });

  it("filters by inclusive-from exclusive-to date range", () => {
    const report = aggregateEffort(events, {
      projectId: "prj_a",
      from: T1,
      to: T2,
    });
    // T1: ack 30, fail-qa 45+15; T2 is exclusive so tsk_1 is out
    assert.equal(report.byStage.ack.minutes, 30);
    assert.equal(report.byStage.dev.minutes, 45);
    assert.equal(report.byStage.qa.minutes, 15);
  });

  it("groups by role", () => {
    const report = aggregateEffort(events, { projectId: "prj_a" });
    assert.equal(report.byRole.PM?.minutes, 60);
    assert.equal(report.byRole.QA?.minutes, 30 + 90 + 15);
    assert.equal(report.byRole.DEVELOPER?.minutes, 180 + 45);
    assert.equal(report.byRole.ADMIN?.minutes, 60);
  });

  it("returns zeros for empty fixtures", () => {
    const report = aggregateEffort([]);
    assert.equal(report.totalMinutes, 0);
    assert.equal(report.totalHours, 0);
    assert.equal(report.byStage.ack.minutes, 0);
    assert.equal(report.byStage.dev.count, 0);
    assert.equal(report.byStage.qa.hours, 0);
    assert.deepEqual(report.byRole, {});
    assert.deepEqual(report.byProject, {});
    assert.deepEqual(report.bySprint, {});
  });
});

describe("qaEffortFromEvents (PMS-QA-006)", () => {
  it("returns task-level QA effort only", () => {
    const events = effortEventsFromRows({ tickets, tasks });
    const qa = qaEffortFromEvents(events, { projectId: "prj_a" });
    assert.equal(qa.totalMinutes, 105);
    assert.equal(qa.totalHours, 1.8);
    assert.equal(qa.taskCount, 2);
    assert.deepEqual(qa.tasks.map((row) => row.taskId).sort(), [
      "tsk_1",
      "tsk_fail_qa",
    ]);
    assert.equal(qa.tasks.find((row) => row.taskId === "tsk_1")?.hours, 1.5);
  });
});
