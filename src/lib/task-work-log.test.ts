import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nextWorkLogRound, summarizeWorkLogs } from "./task-work-log";

describe("task work log helpers", () => {
  it("increments round numbers sequentially", () => {
    assert.equal(nextWorkLogRound(0), 1);
    assert.equal(nextWorkLogRound(1), 2);
    assert.equal(nextWorkLogRound(4), 5);
  });

  it("accumulates dev, qa, and pm effort across multiple rounds without overwriting", () => {
    const summary = summarizeWorkLogs([
      { role: "DEVELOPER", action: "DEV_HANDOFF", effortMinutes: 45 },
      { role: "QA", action: "QA_RESEND_TO_DEV", effortMinutes: 20 },
      { role: "DEVELOPER", action: "DEV_HANDOFF", effortMinutes: 30 },
      { role: "QA", action: "QA_PASS", effortMinutes: 15 },
      { role: "PM", action: "LOG_EFFORT", effortMinutes: 10 },
    ]);
    assert.equal(summary.rounds, 5);
    assert.equal(summary.devMinutes, 75);
    assert.equal(summary.qaMinutes, 35);
    assert.equal(summary.pmMinutes, 10);
    assert.equal(summary.totalMinutes, 120);
  });
});
