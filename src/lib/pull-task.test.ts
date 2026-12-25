import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canPullBacklogItem,
  canUpdateTask,
} from "./permissions";
import {
  ACTIVE_TASK_STATUSES,
  assertCanChangeTaskStatus,
  assertCanPull,
  BOARD_TASK_STATUSES,
  canTransitionTask,
  completedAtForStatus,
  isActiveTaskStatus,
  nextTaskStatuses,
  PullTaskError,
  resolvePullAction,
  TASK_STATUS_VALUES,
  TASK_TRANSITIONS,
  type TaskStatus,
} from "./pull-task";
import type { AppRole } from "./types";

const ALL_ROLES: AppRole[] = [
  "MANAGEMENT",
  "QA",
  "DEVELOPER",
  "PM",
  "ADMIN",
];

describe("pull permissions (PMS-TSK-001)", () => {
  it("lets only DEVELOPER and ADMIN pull a backlog item", () => {
    assert.equal(canPullBacklogItem("DEVELOPER"), true);
    assert.equal(canPullBacklogItem("ADMIN"), true);
    assert.equal(canPullBacklogItem("QA"), false);
    assert.equal(canPullBacklogItem("PM"), false);
    assert.equal(canPullBacklogItem("MANAGEMENT"), false);
  });

  it("lets ADMIN update any task and the owner update theirs", () => {
    assert.equal(canUpdateTask("ADMIN", "dev1", "admin"), true);
    assert.equal(canUpdateTask("DEVELOPER", "dev1", "dev1"), true);
    assert.equal(canUpdateTask("DEVELOPER", "dev1", "dev2"), false);
    assert.equal(canUpdateTask("QA", "qa1", "qa1"), true);
    assert.equal(canUpdateTask("QA", "dev1", "qa1"), false);
    assert.equal(canUpdateTask("PM", "dev1", "pm1"), false);
    assert.equal(canUpdateTask("MANAGEMENT", "dev1", "m1"), false);
  });
});

describe("task statuses (PMS-TSK-003, PMS-BRD-001)", () => {
  it("supports the required task statuses", () => {
    assert.deepEqual([...TASK_STATUS_VALUES], [
      "TODO",
      "IN_PROGRESS",
      "IN_QA",
      "FAILED_QA",
      "DONE",
      "CANCELLED",
    ]);
  });

  it("uses only task statuses as board columns", () => {
    assert.deepEqual([...BOARD_TASK_STATUSES], [...TASK_STATUS_VALUES]);
    for (const status of BOARD_TASK_STATUSES) {
      assert.equal(
        (TASK_STATUS_VALUES as readonly string[]).includes(status),
        true,
      );
    }
    assert.equal(
      (BOARD_TASK_STATUSES as readonly string[]).includes("OPEN"),
      false,
    );
    assert.equal(
      (BOARD_TASK_STATUSES as readonly string[]).includes("RESOLVED"),
      false,
    );
  });

  it("treats DONE and CANCELLED as inactive", () => {
    assert.deepEqual([...ACTIVE_TASK_STATUSES], [
      "TODO",
      "IN_PROGRESS",
      "IN_QA",
      "FAILED_QA",
    ]);
    for (const status of TASK_STATUS_VALUES) {
      assert.equal(
        isActiveTaskStatus(status),
        status !== "DONE" && status !== "CANCELLED",
      );
    }
  });
});

describe("task status transitions (PMS-TSK-003–005)", () => {
  const allowed: Array<[TaskStatus, TaskStatus]> = [
    ["TODO", "IN_PROGRESS"],
    ["TODO", "CANCELLED"],
    ["IN_PROGRESS", "TODO"],
    ["IN_PROGRESS", "IN_QA"],
    ["IN_PROGRESS", "DONE"],
    ["IN_PROGRESS", "FAILED_QA"],
    ["IN_PROGRESS", "CANCELLED"],
    ["IN_QA", "IN_PROGRESS"],
    ["IN_QA", "FAILED_QA"],
    ["IN_QA", "DONE"],
    ["FAILED_QA", "IN_PROGRESS"],
    ["FAILED_QA", "CANCELLED"],
    ["CANCELLED", "TODO"],
  ];

  it("allows every documented hop", () => {
    for (const [from, to] of allowed) {
      assert.equal(
        canTransitionTask(from, to),
        true,
        `expected ${from} → ${to}`,
      );
    }
  });

  it("rejects every undocumented hop", () => {
    const allowedSet = new Set(allowed.map(([from, to]) => `${from}->${to}`));
    for (const from of TASK_STATUS_VALUES) {
      for (const to of TASK_STATUS_VALUES) {
        if (from === to) {
          assert.equal(canTransitionTask(from, to), false, `self ${from}`);
          continue;
        }
        const ok = allowedSet.has(`${from}->${to}`);
        assert.equal(
          canTransitionTask(from, to),
          ok,
          `${from} → ${to} should be ${ok ? "allowed" : "rejected"}`,
        );
      }
    }
  });

  it("records completion date only when reaching DONE", () => {
    const now = new Date("2026-12-23T04:00:00.000Z");
    assert.equal(completedAtForStatus("DONE", now)?.toISOString(), now.toISOString());
    assert.equal(completedAtForStatus("IN_QA", now), null);
    assert.equal(completedAtForStatus("CANCELLED", now), null);
    assert.equal(completedAtForStatus("FAILED_QA", now), null);
  });

  it("lists next statuses from the transition map", () => {
    assert.deepEqual(nextTaskStatuses("TODO"), [...TASK_TRANSITIONS.TODO]);
    assert.deepEqual(nextTaskStatuses("DONE"), []);
  });
});

describe("pull requires active sprint membership (PMS-TSK-001)", () => {
  const base = {
    role: "DEVELOPER" as AppRole,
    projectStatus: "ACTIVE" as const,
    itemSprintId: "spr_active",
    sprintState: "ACTIVE" as const,
    activeTask: null,
  };

  it("creates a task when the item is in the active sprint", () => {
    assert.deepEqual(assertCanPull(base), { action: "create" });
    assert.deepEqual(resolvePullAction(null), { action: "create" });
  });

  it("denies pull when the item is not on a sprint", () => {
    assert.throws(
      () =>
        assertCanPull({
          ...base,
          itemSprintId: null,
          sprintState: null,
        }),
      (error: unknown) => {
        assert.ok(error instanceof PullTaskError);
        assert.match(error.message, /not in a sprint/i);
        return true;
      },
    );
  });

  it("denies pull when the sprint is planned or closed", () => {
    assert.throws(
      () => assertCanPull({ ...base, sprintState: "PLANNED" }),
      PullTaskError,
    );
    assert.throws(
      () =>
        assertCanPull({
          ...base,
          sprintState: "CLOSED",
        }),
      (error: unknown) => {
        assert.ok(error instanceof PullTaskError);
        assert.match(error.message, /active sprint/i);
        return true;
      },
    );
  });

  it("denies pull on an archived project", () => {
    assert.throws(
      () => assertCanPull({ ...base, projectStatus: "ARCHIVED" }),
      (error: unknown) => {
        assert.ok(error instanceof PullTaskError);
        assert.match(error.message, /archived/i);
        return true;
      },
    );
  });

  it("denies pull for roles that cannot pull", () => {
    for (const role of ALL_ROLES.filter((r) => !canPullBacklogItem(r))) {
      assert.throws(
        () => assertCanPull({ ...base, role }),
        (error: unknown) => {
          assert.ok(error instanceof PullTaskError);
          assert.match(error.message, /developers and admins/i);
          return true;
        },
      );
    }
  });
});

describe("one active task per backlog item (PMS-TSK-006)", () => {
  const base = {
    role: "DEVELOPER" as AppRole,
    projectStatus: "ACTIVE" as const,
    itemSprintId: "spr_active",
    sprintState: "ACTIVE" as const,
  };

  it("denies a second pull while a task is still active", () => {
    for (const status of ACTIVE_TASK_STATUSES) {
      if (status === "FAILED_QA") continue;
      assert.throws(
        () =>
          assertCanPull({
            ...base,
            activeTask: { id: "task_1", status },
          }),
        (error: unknown) => {
          assert.ok(error instanceof PullTaskError);
          assert.match(error.message, /already have an active task/i);
          return true;
        },
        status,
      );
    }
  });

  it("reopens the same task after FAILED_QA", () => {
    assert.deepEqual(
      assertCanPull({
        ...base,
        activeTask: { id: "task_fail", status: "FAILED_QA" },
      }),
      { action: "reopen", taskId: "task_fail" },
    );
  });

  it("creates a new task after DONE or CANCELLED", () => {
    assert.deepEqual(
      assertCanPull({
        ...base,
        activeTask: { id: "task_done", status: "DONE" },
      }),
      { action: "create" },
    );
    assert.deepEqual(
      assertCanPull({
        ...base,
        activeTask: { id: "task_cancel", status: "CANCELLED" },
      }),
      { action: "create" },
    );
  });
});

describe("task status permission (PMS-BRD-003)", () => {
  const ctx = {
    ownerId: "dev1",
    userId: "dev1",
    projectStatus: "ACTIVE",
    sprintState: "ACTIVE",
  };

  it("lets the owner move TODO → IN_PROGRESS → IN_QA", () => {
    assertCanChangeTaskStatus({
      ...ctx,
      role: "DEVELOPER",
      from: "TODO",
      to: "IN_PROGRESS",
    });
    assertCanChangeTaskStatus({
      ...ctx,
      role: "DEVELOPER",
      from: "IN_PROGRESS",
      to: "IN_QA",
    });
  });

  it("blocks the owner from QA pass/fail (Phase 6)", () => {
    assert.throws(
      () =>
        assertCanChangeTaskStatus({
          ...ctx,
          role: "DEVELOPER",
          from: "IN_QA",
          to: "DONE",
        }),
      PullTaskError,
    );
    assert.throws(
      () =>
        assertCanChangeTaskStatus({
          ...ctx,
          role: "DEVELOPER",
          from: "IN_QA",
          to: "FAILED_QA",
        }),
      PullTaskError,
    );
  });

  it("lets ADMIN complete from IN_QA and reopen FAILED_QA", () => {
    assertCanChangeTaskStatus({
      ...ctx,
      role: "ADMIN",
      userId: "admin",
      from: "IN_QA",
      to: "DONE",
    });
    assertCanChangeTaskStatus({
      ...ctx,
      role: "ADMIN",
      userId: "admin",
      from: "FAILED_QA",
      to: "IN_PROGRESS",
    });
  });

  it("blocks a different developer from changing the task", () => {
    assert.throws(
      () =>
        assertCanChangeTaskStatus({
          ...ctx,
          role: "DEVELOPER",
          userId: "dev2",
          from: "TODO",
          to: "IN_PROGRESS",
        }),
      PullTaskError,
    );
  });

  it("blocks status changes when the sprint is not active", () => {
    assert.throws(
      () =>
        assertCanChangeTaskStatus({
          ...ctx,
          role: "DEVELOPER",
          from: "TODO",
          to: "IN_PROGRESS",
          sprintState: "CLOSED",
        }),
      (error: unknown) => {
        assert.ok(error instanceof PullTaskError);
        assert.match(error.message, /sprint is active/i);
        return true;
      },
    );
  });

  it("blocks status changes on an archived project", () => {
    assert.throws(
      () =>
        assertCanChangeTaskStatus({
          ...ctx,
          role: "ADMIN",
          userId: "admin",
          from: "IN_QA",
          to: "DONE",
          projectStatus: "ARCHIVED",
        }),
      PullTaskError,
    );
  });
});
