import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calendarDateKey, calendarDateUtc } from "./bangkok-calendar";
import {
  buildSprintReport,
  sprintCalendarDays,
  type SprintReportItem,
} from "./sprint-report-stats";

const START = calendarDateUtc(2025, 11, 9); // 2025-12-09
const END = calendarDateUtc(2025, 11, 23); // 2025-12-23

const items: SprintReportItem[] = [
  {
    id: "pbi_8",
    kind: "PBI",
    storyPoints: 8,
    status: "IN_PROGRESS",
    sprintId: "spr_1",
    sprintCompletedId: null,
    completedAt: calendarDateUtc(2025, 11, 16),
    taskStatuses: ["DONE"],
  },
  {
    id: "pbi_5",
    kind: "PBI",
    storyPoints: 5,
    status: "OPEN",
    sprintId: "spr_1",
    sprintCompletedId: null,
    completedAt: null,
    taskStatuses: ["IN_PROGRESS"],
  },
  {
    id: "bug_ignored",
    kind: "BUG",
    storyPoints: 13,
    status: "RESOLVED",
    sprintId: "spr_1",
    sprintCompletedId: "spr_1",
    completedAt: calendarDateUtc(2025, 11, 10),
    taskStatuses: ["DONE"],
  },
  {
    id: "pbi_no_points",
    kind: "PBI",
    storyPoints: null,
    status: "RESOLVED",
    sprintId: "spr_1",
    sprintCompletedId: "spr_1",
    completedAt: calendarDateUtc(2025, 11, 11),
    taskStatuses: ["DONE"],
  },
  {
    id: "pbi_other_sprint",
    kind: "PBI",
    storyPoints: 3,
    status: "RESOLVED",
    sprintId: "spr_9",
    sprintCompletedId: "spr_9",
    completedAt: calendarDateUtc(2025, 11, 12),
    taskStatuses: ["DONE"],
  },
];

describe("sprintCalendarDays", () => {
  it("includes start and end for a 14-day Tuesday window", () => {
    const days = sprintCalendarDays(START, END);
    assert.equal(days.length, 15);
    assert.equal(calendarDateKey(days[0]!), "2025-12-09");
    assert.equal(calendarDateKey(days[14]!), "2025-12-23");
  });

  it("returns a single day when start equals end", () => {
    const days = sprintCalendarDays(START, START);
    assert.equal(days.length, 1);
    assert.equal(calendarDateKey(days[0]!), "2025-12-09");
  });
});

describe("buildSprintReport (PMS-RPT-003)", () => {
  const report = buildSprintReport({
    sprint: { id: "spr_1", startDate: START, endDate: END },
    items,
  });

  it("commits PBI story points in the sprint and ignores BUG / other sprints", () => {
    assert.equal(report.committedPoints, 13);
    assert.equal(report.itemCount, 4);
    assert.equal(report.pbiCount, 3);
  });

  it("counts done points from completed PBI only", () => {
    assert.equal(report.donePoints, 8);
    assert.equal(report.remainingPoints, 5);
  });

  it("builds a burndown with ideal remaining from committed to zero", () => {
    assert.equal(report.burndown.length, 15);
    assert.equal(report.burndown[0]!.date, "2025-12-09");
    assert.equal(report.burndown[0]!.idealRemaining, 13);
    assert.equal(report.burndown[14]!.date, "2025-12-23");
    assert.equal(report.burndown[14]!.idealRemaining, 0);
    assert.equal(report.burndown[7]!.idealRemaining, 6.5);
  });

  it("drops actual remaining on the completion calendar day", () => {
    const before = report.burndown.find((row) => row.date === "2025-12-15");
    const onDay = report.burndown.find((row) => row.date === "2025-12-16");
    assert.equal(before?.actualRemaining, 13);
    assert.equal(onDay?.actualRemaining, 5);
    assert.equal(report.burndown[14]!.actualRemaining, 5);
  });

  it("treats PBI already complete without a timestamp as done from day one", () => {
    const closedItem: SprintReportItem = {
      id: "pbi_closed",
      kind: "PBI",
      storyPoints: 2,
      status: "OPEN",
      sprintId: "spr_1",
      sprintCompletedId: "spr_1",
      completedAt: null,
      taskStatuses: ["DONE"],
    };
    const closed = buildSprintReport({
      sprint: { id: "spr_1", startDate: START, endDate: END },
      items: [...items, closedItem],
    });
    assert.equal(closed.committedPoints, 15);
    assert.equal(closed.donePoints, 10);
    assert.equal(closed.burndown[0]!.actualRemaining, 13);
    assert.equal(
      closed.burndown.find((row) => row.date === "2025-12-16")?.actualRemaining,
      5,
    );
  });

  it("includes items completed in this sprint after they left sprintId", () => {
    const leftover: SprintReportItem = {
      id: "pbi_completed_left",
      kind: "PBI",
      storyPoints: 1,
      status: "OPEN",
      sprintId: null,
      sprintCompletedId: "spr_1",
      completedAt: calendarDateUtc(2025, 11, 12),
      taskStatuses: ["DONE"],
    };
    const reportWithLeftover = buildSprintReport({
      sprint: { id: "spr_1", startDate: START, endDate: END },
      items: [...items, leftover],
    });
    assert.equal(reportWithLeftover.committedPoints, 14);
    assert.equal(reportWithLeftover.donePoints, 9);
  });

  it("returns zeros and a still-dated burndown for an empty sprint", () => {
    const empty = buildSprintReport({
      sprint: { id: "spr_empty", startDate: START, endDate: END },
      items: [],
    });
    assert.equal(empty.committedPoints, 0);
    assert.equal(empty.donePoints, 0);
    assert.equal(empty.remainingPoints, 0);
    assert.equal(empty.burndown.length, 15);
    assert.equal(empty.burndown[0]!.idealRemaining, 0);
    assert.equal(empty.burndown[0]!.actualRemaining, 0);
  });

  it("does not treat old RESOLVED issue status as done without child tasks", () => {
    const stale: SprintReportItem = {
      id: "pbi_stale",
      kind: "PBI",
      storyPoints: 3,
      status: "RESOLVED",
      sprintId: "spr_1",
      sprintCompletedId: null,
      completedAt: null,
      taskStatuses: ["IN_QA"],
    };
    const staleReport = buildSprintReport({
      sprint: { id: "spr_1", startDate: START, endDate: END },
      items: [stale],
    });
    assert.equal(staleReport.committedPoints, 3);
    assert.equal(staleReport.donePoints, 0);
  });
});
