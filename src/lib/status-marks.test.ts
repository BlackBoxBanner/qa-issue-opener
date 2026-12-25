import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { markColor } from "./status-marks";

describe("markColor", () => {
  it("uses a named token for each issue status", () => {
    assert.equal(markColor("issue", "IN_PROGRESS"), "var(--mark-progress)");
    assert.equal(markColor("issue", "RESOLVED"), "var(--mark-resolved)");
  });

  it("falls back when the status is unknown", () => {
    assert.equal(markColor("issue", "NOPE"), "var(--mark-open)");
  });

  it("uses the test-case table", () => {
    assert.equal(markColor("testCase", "PASS"), "var(--mark-resolved)");
  });

  it("uses the ticket table", () => {
    assert.equal(markColor("ticket", "NEEDS_INFO"), "var(--mark-sent)");
    assert.equal(markColor("ticket", "SENT_TO_BACKLOG"), "var(--mark-resolved)");
  });

  it("uses the sprint table", () => {
    assert.equal(markColor("sprint", "PLANNED"), "var(--mark-open)");
    assert.equal(markColor("sprint", "ACTIVE"), "var(--mark-progress)");
    assert.equal(markColor("sprint", "CLOSED"), "var(--mark-resolved)");
  });

  it("uses the task table", () => {
    assert.equal(markColor("task", "TODO"), "var(--mark-open)");
    assert.equal(markColor("task", "IN_QA"), "var(--mark-sent)");
    assert.equal(markColor("task", "FAILED_QA"), "var(--mark-reopened)");
    assert.equal(markColor("task", "DONE"), "var(--mark-resolved)");
  });

  it("uses the release table", () => {
    assert.equal(markColor("release", "PLANNED"), "var(--mark-open)");
    assert.equal(markColor("release", "SHIPPED"), "var(--mark-resolved)");
    assert.equal(markColor("release", "CANCELLED"), "var(--mark-closed)");
  });
});
