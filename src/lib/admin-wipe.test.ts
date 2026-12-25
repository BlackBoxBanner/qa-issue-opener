import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  openWorkWhere,
  qaCreatedWhere,
  WIPE_EVERYTHING_MODELS,
} from "./admin-wipe";

describe("admin wipe (PMS work data)", () => {
  it("deletes Ticket/BacklogItem/Task before Issue on everything", () => {
    const order = [...WIPE_EVERYTHING_MODELS];
    assert.ok(order.indexOf("task") < order.indexOf("backlogItem"));
    assert.ok(order.indexOf("ticket") < order.indexOf("backlogItem"));
    assert.ok(order.indexOf("backlogItem") < order.indexOf("issue"));
    assert.ok(order.indexOf("sprint") < order.indexOf("issue"));
    assert.ok(order.includes("release"));
  });

  it("open wipe targets OPEN tickets, OPEN/REOPENED backlog, and OPEN issues", () => {
    const where = openWorkWhere();
    assert.deepEqual(where.ticket, { status: "OPEN" });
    assert.deepEqual(where.backlogItem, {
      status: { in: ["OPEN", "REOPENED"] },
    });
    assert.deepEqual(where.issue, { status: "OPEN" });
  });

  it("qa_created wipe includes tickets and backlog created by QA, not only issues", () => {
    const where = qaCreatedWhere();
    assert.deepEqual(where.ticket, { openedBy: { role: "QA" } });
    assert.deepEqual(where.backlogItem, { createdBy: { role: "QA" } });
    assert.deepEqual(where.issue, { createdBy: { role: "QA" } });
  });
});
