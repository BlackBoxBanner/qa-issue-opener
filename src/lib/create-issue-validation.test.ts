import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BUG_BACKLOG_MIN_LENGTHS,
  createBugBacklogFieldError,
  createIssueFieldError,
} from "./create-issue-validation";

const complete = {
  scope: "BACKEND",
  description: "Checkout fails when coupon is applied.",
  reproductionSteps: "1. Open cart\n2. Add coupon\n3. Submit",
  expectedResult: "Order completes",
  actualResult: "500 error",
  severity: "HIGH" as const,
  mediaCount: 1,
  requireMedia: true,
  reportingEffortMinutes: 30,
  requireReportingEffort: true,
};

describe("createIssueFieldError", () => {
  it("requires a scope", () => {
    assert.equal(
      createIssueFieldError({ scope: "", mediaCount: 1, requireMedia: true }),
      "chooseScope",
    );
  });

  it("requires media when the workspace says so", () => {
    assert.equal(
      createIssueFieldError({
        scope: "BACKEND",
        mediaCount: 0,
        requireMedia: true,
      }),
      "addMediaUrl",
    );
  });

  it("allows an empty media list when media is optional", () => {
    assert.equal(
      createIssueFieldError({
        scope: "BACKEND",
        mediaCount: 0,
        requireMedia: false,
      }),
      null,
    );
  });
});

describe("createBugBacklogFieldError", () => {
  it("accepts a complete BUG payload", () => {
    assert.equal(createBugBacklogFieldError(complete), null);
  });

  it("requires severity", () => {
    assert.equal(
      createBugBacklogFieldError({ ...complete, severity: null }),
      "chooseSeverity",
    );
  });

  it("requires description, repro, expected, and actual minimum lengths", () => {
    assert.equal(
      createBugBacklogFieldError({
        ...complete,
        description: "short",
      }),
      "descriptionTooShort",
    );
    assert.equal(
      createBugBacklogFieldError({
        ...complete,
        reproductionSteps: "x".repeat(
          BUG_BACKLOG_MIN_LENGTHS.reproductionSteps - 1,
        ),
      }),
      "reproductionTooShort",
    );
    assert.equal(
      createBugBacklogFieldError({
        ...complete,
        expectedResult: "no",
      }),
      "expectedTooShort",
    );
    assert.equal(
      createBugBacklogFieldError({
        ...complete,
        actualResult: "no",
      }),
      "actualTooShort",
    );
  });

  it("requires media when the workspace says so", () => {
    assert.equal(
      createBugBacklogFieldError({
        ...complete,
        mediaCount: 0,
        requireMedia: true,
      }),
      "addMediaUrl",
    );
  });

  it("requires reporting effort when QA filing a BUG", () => {
    assert.equal(
      createBugBacklogFieldError({
        ...complete,
        reportingEffortMinutes: null,
        requireReportingEffort: true,
      }),
      "reportingEffortRequired",
    );
  });
});
