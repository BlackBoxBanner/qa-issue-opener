import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canHandoffToQa,
  canTestTask,
} from "./permissions";
import {
  QaLoopError,
  assertCanHandoffToQa,
  assertCanRecordQaResult,
  assertQaHasTestCases,
  completedAtForQaResult,
  isQaResult,
  normalizeTestCaseWorkLinks,
  workLinksFromBacklogOption,
  qaHandoffStatus,
  qaResultStatus,
  reopenAfterQaFail,
  resolveDevTaskTargetId,
} from "./qa-loop";
import {
  PullTaskError,
  canTransitionTask,
  resolvePullAction,
} from "./pull-task";
import type { AppRole } from "./types";

const ALL_ROLES: AppRole[] = [
  "MANAGEMENT",
  "QA",
  "DEVELOPER",
  "PM",
  "ADMIN",
];

const ctx = {
  ownerId: "dev1",
  userId: "dev1",
  projectStatus: "ACTIVE",
  sprintState: "ACTIVE",
};

describe("QA permissions (PMS-QA-002, PMS-QA-004)", () => {
  it("lets the owning developer or ADMIN hand off to QA", () => {
    assert.equal(canHandoffToQa("DEVELOPER", "dev1", "dev1"), true);
    assert.equal(canHandoffToQa("ADMIN", "dev1", "admin"), true);
    assert.equal(canHandoffToQa("DEVELOPER", "dev1", "dev2"), false);
    assert.equal(canHandoffToQa("QA", "dev1", "qa1"), false);
    assert.equal(canHandoffToQa("PM", "dev1", "pm1"), false);
    assert.equal(canHandoffToQa("MANAGEMENT", "dev1", "m1"), false);
  });

  it("lets only QA and ADMIN record a QA result", () => {
    assert.equal(canTestTask("QA"), true);
    assert.equal(canTestTask("ADMIN"), true);
    for (const role of ALL_ROLES.filter((r) => r !== "QA" && r !== "ADMIN")) {
      assert.equal(canTestTask(role), false, role);
    }
  });
});

describe("QA handoff (PMS-QA-002)", () => {
  it("moves IN_PROGRESS to IN_QA", () => {
    assert.equal(qaHandoffStatus("IN_PROGRESS"), "IN_QA");
    assert.equal(
      assertCanHandoffToQa({
        ...ctx,
        role: "DEVELOPER",
        from: "IN_PROGRESS",
      }),
      "IN_QA",
    );
  });

  it("rejects handoff from any status other than IN_PROGRESS", () => {
    for (const from of [
      "TODO",
      "IN_QA",
      "FAILED_QA",
      "DONE",
      "CANCELLED",
    ] as const) {
      assert.throws(() => qaHandoffStatus(from), QaLoopError, from);
    }
  });

  it("blocks a non-owner developer from handing off", () => {
    assert.throws(
      () =>
        assertCanHandoffToQa({
          ...ctx,
          role: "DEVELOPER",
          userId: "dev2",
          from: "IN_PROGRESS",
        }),
      (error: unknown) => {
        assert.ok(error instanceof QaLoopError);
        assert.match(error.message, /owner or a developer/i);
        return true;
      },
    );
  });

  it("blocks QA from handing off", () => {
    assert.throws(
      () =>
        assertCanHandoffToQa({
          ...ctx,
          role: "QA",
          userId: "qa1",
          from: "IN_PROGRESS",
        }),
      QaLoopError,
    );
  });
});

describe("QA result transitions (PMS-QA-004, PMS-QA-005, PMS-TSK-004–005)", () => {
  it("accepts pass and fail", () => {
    assert.equal(isQaResult("pass"), true);
    assert.equal(isQaResult("fail"), true);
    assert.equal(isQaResult("DONE"), false);
  });

  it("maps pass to DONE and fail to FAILED_QA", () => {
    assert.equal(qaResultStatus("pass"), "DONE");
    assert.equal(qaResultStatus("fail"), "FAILED_QA");
  });

  it("lets QA pass from IN_QA to DONE with a completion date", () => {
    const now = new Date("2026-12-23T04:00:00.000Z");
    assert.equal(
      assertCanRecordQaResult({
        ...ctx,
        role: "QA",
        from: "IN_QA",
        result: "pass",
      }),
      "DONE",
    );
    assert.equal(
      completedAtForQaResult("pass", now)?.toISOString(),
      now.toISOString(),
    );
  });

  it("requires at least one test case for QA tasks and targets sourceTaskId on resend", () => {
    assert.throws(() => assertQaHasTestCases("QA", 0), QaLoopError);
    assert.doesNotThrow(() => assertQaHasTestCases("QA", 1));
    assert.doesNotThrow(() => assertQaHasTestCases("DEV", 0));
    assert.doesNotThrow(() => assertQaHasTestCases("PM", 0));
    assert.equal(resolveDevTaskTargetId("dev_exact", "dev_latest"), "dev_exact");
    assert.equal(resolveDevTaskTargetId(null, "dev_latest"), "dev_latest");
    assert.equal(resolveDevTaskTargetId(null, null), null);
  });

  it("lets QA fail from IN_QA to FAILED_QA without a completion date", () => {
    const now = new Date("2026-12-23T04:00:00.000Z");
    assert.equal(
      assertCanRecordQaResult({
        ...ctx,
        role: "QA",
        from: "IN_QA",
        result: "fail",
      }),
      "FAILED_QA",
    );
    assert.equal(completedAtForQaResult("fail", now), null);
  });

  it("lets ADMIN record pass and fail", () => {
    assert.equal(
      assertCanRecordQaResult({
        ...ctx,
        role: "ADMIN",
        from: "IN_QA",
        result: "pass",
      }),
      "DONE",
    );
    assert.equal(
      assertCanRecordQaResult({
        ...ctx,
        role: "ADMIN",
        from: "IN_QA",
        result: "fail",
      }),
      "FAILED_QA",
    );
  });

  it("blocks the developer from recording a QA result", () => {
    assert.throws(
      () =>
        assertCanRecordQaResult({
          ...ctx,
          role: "DEVELOPER",
          from: "IN_QA",
          result: "pass",
        }),
      (error: unknown) => {
        assert.ok(error instanceof QaLoopError);
        assert.match(error.message, /only qa and admins/i);
        return true;
      },
    );
  });

  it("lets QA record a result on their in-progress task", () => {
    assert.equal(
      assertCanRecordQaResult({
        ...ctx,
        role: "QA",
        from: "IN_PROGRESS",
        result: "pass",
      }),
      "DONE",
    );
  });

  it("rejects a result when the task is not in QA or in progress", () => {
    assert.throws(
      () =>
        assertCanRecordQaResult({
          ...ctx,
          role: "QA",
          from: "TODO",
          result: "fail",
        }),
      QaLoopError,
    );
  });

  it("blocks results on an archived project or inactive sprint", () => {
    assert.throws(
      () =>
        assertCanRecordQaResult({
          ...ctx,
          role: "QA",
          from: "IN_QA",
          result: "pass",
          projectStatus: "ARCHIVED",
        }),
      QaLoopError,
    );
    assert.throws(
      () =>
        assertCanRecordQaResult({
          ...ctx,
          role: "QA",
          from: "IN_QA",
          result: "fail",
          sprintState: "CLOSED",
        }),
      QaLoopError,
    );
  });
});

describe("fail returns the task to IN_PROGRESS (PMS-QA-005, PMS-TSK-004)", () => {
  it("keeps the Phase 5 FAILED_QA → IN_PROGRESS re-pull on the same row", () => {
    assert.equal(canTransitionTask("FAILED_QA", "IN_PROGRESS"), true);
    assert.deepEqual(reopenAfterQaFail("task_fail"), {
      action: "reopen",
      taskId: "task_fail",
    });
    assert.deepEqual(
      resolvePullAction({ id: "task_fail", status: "FAILED_QA" }),
      { action: "reopen", taskId: "task_fail" },
    );
  });

  it("does not create a second task while FAILED_QA is still active", () => {
    assert.throws(
      () => resolvePullAction({ id: "task_fail", status: "IN_QA" }),
      PullTaskError,
    );
  });
});

describe("test-case work links (PMS-QA-003)", () => {
  it("keeps issueId, taskId, and backlogItemId independently", () => {
    assert.deepEqual(
      normalizeTestCaseWorkLinks({
        issueId: "iss_1",
        taskId: "task_1",
        backlogItemId: "bli_1",
      }),
      { issueId: "iss_1", taskId: "task_1", backlogItemId: "bli_1" },
    );
  });

  it("fills backlogItemId from the task when only taskId is set", () => {
    assert.deepEqual(
      normalizeTestCaseWorkLinks({ taskId: "task_1" }, "bli_from_task"),
      {
        issueId: undefined,
        taskId: "task_1",
        backlogItemId: "bli_from_task",
      },
    );
  });

  it("allows a backlog-only link without a task", () => {
    assert.deepEqual(
      normalizeTestCaseWorkLinks({
        issueId: null,
        taskId: null,
        backlogItemId: "bli_1",
      }),
      { issueId: null, taskId: null, backlogItemId: "bli_1" },
    );
  });

  it("maps a search pick onto backlogItemId (and issueId when migrated)", () => {
    assert.deepEqual(workLinksFromBacklogOption(null), {
      backlogItemId: null,
      issueId: null,
    });
    assert.deepEqual(
      workLinksFromBacklogOption({ id: "bli_new", issueId: null }),
      { backlogItemId: "bli_new", issueId: null },
    );
    assert.deepEqual(
      workLinksFromBacklogOption({ id: "bli_bug", issueId: "iss_1" }),
      { backlogItemId: "bli_bug", issueId: "iss_1" },
    );
  });
});
