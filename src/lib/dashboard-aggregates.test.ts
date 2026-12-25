import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  backlogWorkspaceWhere,
  emptyIssueStatusCounts,
  fillStatusCounts,
  openUnassignedBacklogWhere,
  overdueBacklogWhere,
} from "./dashboard-aggregates";

describe("dashboard backlog aggregation (PMS-RPT-001)", () => {
  it("scopes counts through project.workspaceId, not Issue rows", () => {
    assert.deepEqual(backlogWorkspaceWhere("ws_a"), {
      project: { workspaceId: "ws_a" },
    });
  });

  it("counts unassigned OPEN and REOPENED backlog items", () => {
    assert.deepEqual(openUnassignedBacklogWhere("ws_a"), {
      project: { workspaceId: "ws_a" },
      assigneeId: null,
      status: { in: ["OPEN", "REOPENED"] },
    });
  });

  it("treats migrated issue due dates and active task end dates as overdue", () => {
    const today = new Date("2026-12-23T00:00:00.000Z");
    const where = overdueBacklogWhere("ws_a", today);
    assert.deepEqual(where.project, { workspaceId: "ws_a" });
    assert.deepEqual(where.status, { notIn: ["RESOLVED", "CLOSED"] });
    assert.equal(where.OR?.length, 2);
    assert.deepEqual(where.OR?.[0], {
      issue: { is: { dueDate: { lt: today } } },
    });
    assert.deepEqual(where.OR?.[1], {
      tasks: {
        some: {
          endDate: { lt: today },
          status: { notIn: ["DONE", "CANCELLED"] },
        },
      },
    });
  });

  it("fills every issue-status key from groupBy rows", () => {
    const counts = fillStatusCounts([
      { status: "OPEN", _count: { _all: 3 } },
      { status: "RESOLVED", _count: { _all: 1 } },
    ]);
    assert.equal(counts.OPEN, 3);
    assert.equal(counts.RESOLVED, 1);
    assert.equal(counts.IN_PROGRESS, 0);
    assert.equal(Object.keys(counts).length, Object.keys(emptyIssueStatusCounts()).length);
  });
});
