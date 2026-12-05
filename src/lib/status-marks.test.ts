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
});
