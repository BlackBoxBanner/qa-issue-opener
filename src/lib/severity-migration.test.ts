import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { backlogBugDataFromIssue } from "./backlog-compat";
import {
  isWorkSeverity,
  toLegacyIssueSeverity,
  toWorkSeverity,
  WORK_SEVERITY_VALUES,
} from "./severity";

describe("toWorkSeverity (PMS-BL-011)", () => {
  it("maps MINOR to LOW and MAJOR to MEDIUM", () => {
    assert.equal(toWorkSeverity("MINOR"), "LOW");
    assert.equal(toWorkSeverity("MAJOR"), "MEDIUM");
  });

  it("keeps COSMETIC and BLOCKER", () => {
    assert.equal(toWorkSeverity("COSMETIC"), "COSMETIC");
    assert.equal(toWorkSeverity("BLOCKER"), "BLOCKER");
  });

  it("passes through WorkSeverity including new HIGH", () => {
    assert.equal(toWorkSeverity("LOW"), "LOW");
    assert.equal(toWorkSeverity("MEDIUM"), "MEDIUM");
    assert.equal(toWorkSeverity("HIGH"), "HIGH");
  });

  it("returns null for empty or unknown values", () => {
    assert.equal(toWorkSeverity(null), null);
    assert.equal(toWorkSeverity(undefined), null);
    assert.equal(toWorkSeverity(""), null);
    assert.equal(toWorkSeverity("CRITICAL"), null);
  });
});

describe("WorkSeverity catalog", () => {
  it("includes HIGH and excludes legacy MINOR/MAJOR labels", () => {
    assert.deepEqual([...WORK_SEVERITY_VALUES], [
      "COSMETIC",
      "LOW",
      "MEDIUM",
      "HIGH",
      "BLOCKER",
    ]);
    assert.equal(isWorkSeverity("HIGH"), true);
    assert.equal(isWorkSeverity("MINOR"), false);
    assert.equal(isWorkSeverity("MAJOR"), false);
  });
});

describe("backlogBugDataFromIssue (PMS-BL-010)", () => {
  it("copies code/seq and maps severity onto a BUG item", () => {
    const data = backlogBugDataFromIssue(
      {
        id: "issue_1",
        seq: 42,
        code: "iss-0042",
        title: "Checkout crash",
        description: "detail",
        reproductionSteps: "tap pay",
        expectedResult: "ok",
        actualResult: "crash",
        mediaUrls: ["https://example.com/a.mp4"],
        scope: "STOREFRONT",
        severity: "MAJOR",
        status: "OPEN",
        createdById: "user_qa",
        assigneeId: null,
      },
      "prj_default",
    );
    assert.equal(data.kind, "BUG");
    assert.equal(data.code, "iss-0042");
    assert.equal(data.seq, 42);
    assert.equal(data.severity, "MEDIUM");
    assert.equal(data.issueId, "issue_1");
    assert.equal(data.projectId, "prj_default");
  });
});

describe("toLegacyIssueSeverity (Issue shim)", () => {
  it("reverses LOW/MEDIUM and maps new HIGH onto MAJOR", () => {
    assert.equal(toLegacyIssueSeverity("LOW"), "MINOR");
    assert.equal(toLegacyIssueSeverity("MEDIUM"), "MAJOR");
    assert.equal(toLegacyIssueSeverity("HIGH"), "MAJOR");
    assert.equal(toLegacyIssueSeverity("COSMETIC"), "COSMETIC");
    assert.equal(toLegacyIssueSeverity("BLOCKER"), "BLOCKER");
  });
});
