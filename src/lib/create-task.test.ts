import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAssignTask,
  canClaimTask,
  canCreateBacklogTask,
  canReleaseTask,
} from "./permissions";
import { PullTaskError } from "./pull-task";
import type { AppRole } from "./types";
import {
  assertCanCreateTask,
  assertCanCreateTaskBase,
  canCreateUnassignedQaTask,
  canSendBackToBugOwner,
  defaultTaskDetails,
  defaultTaskStatus,
  defaultTaskTitle,
  visibleTaskTitle,
  nextStatusAfterDevComplete,
  resolveCreateTaskAction,
  resolveCreateTaskStatus,
  taskKindForRole,
} from "./create-task";
import {
  taskBatchCreateSchema,
  taskCreateSchema,
  taskUpdateSchema,
} from "./validators";
import { TASK_STATUS_VALUES } from "./pull-task";

const ALL_ROLES: AppRole[] = ["MANAGEMENT", "QA", "DEVELOPER", "PM", "ADMIN"];

const sprintReady = {
  projectStatus: "ACTIVE" as const,
  itemSprintId: "spr_active",
  sprintState: "ACTIVE" as const,
  actorTask: null,
};

describe("create task permissions", () => {
  it("lets QA, developers, PM, and admins create a backlog task", () => {
    assert.equal(canCreateBacklogTask("QA"), true);
    assert.equal(canCreateBacklogTask("DEVELOPER"), true);
    assert.equal(canCreateBacklogTask("PM"), true);
    assert.equal(canCreateBacklogTask("ADMIN"), true);
    assert.equal(canCreateBacklogTask("MANAGEMENT"), false);
  });

  it("maps QA to a QA task and developers to a DEV task", () => {
    assert.equal(taskKindForRole("QA"), "QA");
    assert.equal(taskKindForRole("DEVELOPER"), "DEV");
    assert.equal(taskKindForRole("ADMIN"), "DEV");
  });
});

describe("per-actor create (sprint sheet)", () => {
  it("creates when this actor has no active task", () => {
    assert.deepEqual(resolveCreateTaskAction(null), { action: "create" });
    assert.deepEqual(
      resolveCreateTaskAction({ id: "task_done", status: "DONE" }),
      { action: "create" },
    );
  });

  it("lets a second actor create while another actor is still working", () => {
    assert.deepEqual(
      assertCanCreateTask({
        ...sprintReady,
        role: "QA",
        actorTask: null,
      }),
      { action: "create" },
    );
  });

  it("denies a second active task for the same actor", () => {
    assert.throws(
      () => resolveCreateTaskAction({ id: "task_1", status: "IN_PROGRESS" }),
      (error: unknown) => {
        assert.ok(error instanceof PullTaskError);
        assert.match(error.message, /already have an active task/i);
        return true;
      },
    );
  });

  it("reopens the same actor task after FAILED_QA", () => {
    assert.deepEqual(
      resolveCreateTaskAction({ id: "task_fail", status: "FAILED_QA" }),
      { action: "reopen", taskId: "task_fail" },
    );
  });

  it("allows pre-made tasks in planning backlog or planned sprints, but rejects closed sprints", () => {
    assert.deepEqual(
      assertCanCreateTask({
        ...sprintReady,
        role: "DEVELOPER",
        itemSprintId: null,
        sprintState: null,
      }),
      { action: "create" },
    );
    assert.deepEqual(
      assertCanCreateTask({
        ...sprintReady,
        role: "QA",
        sprintState: "PLANNED",
      }),
      { action: "create" },
    );
    assert.throws(
      () =>
        assertCanCreateTask({
          ...sprintReady,
          role: "DEVELOPER",
          sprintState: "CLOSED",
        }),
      /closed sprint/i,
    );
  });

  it("denies roles that cannot create tasks", () => {
    for (const role of ALL_ROLES.filter((r) => !canCreateBacklogTask(r))) {
      assert.throws(
        () => assertCanCreateTask({ ...sprintReady, role }),
        /QA, developers, PM, and admins/i,
        role,
      );
    }
  });
});

describe("task template defaults", () => {
  it("copies parent BPI details onto the task", () => {
    const details = defaultTaskDetails({
      title: "Hide tagged products",
      description:
        "สินค้าไหนที่แท็กเป็น ปกติ กับพิเศษ ต้องไม่ให้ขึ้นหน้าแรกหรือหน้าแนะนำ",
      functionalRequirements: "เป็นสินค้าที่ต้องค้นเจอเท่านั้น",
    });
    assert.match(details, /ปกติ กับพิเศษ/);
    assert.match(details, /ค้นเจอเท่านั้น/);
  });

  it("falls back to the parent title when details are empty", () => {
    assert.equal(
      defaultTaskDetails({ title: "Parent title", description: "  " }),
      "Parent title",
    );
  });

  it("names the work type from the actor kind, not the parent title", () => {
    assert.equal(defaultTaskTitle("DEV"), "พัฒนา");
    assert.equal(defaultTaskTitle("QA"), "ทดสอบ");
    assert.equal(defaultTaskTitle("PM"), "วางแผน");
    assert.equal(defaultTaskTitle("DEV", "PM"), "วางแผน");
    assert.equal(taskKindForRole("PM"), "PM");
    assert.equal(taskKindForRole("QA"), "QA");
    assert.equal(taskKindForRole("DEVELOPER"), "DEV");
    assert.equal(canCreateUnassignedQaTask("PBI"), true);
    assert.equal(canCreateUnassignedQaTask("BUG"), false);
    assert.equal(
      canSendBackToBugOwner({
        backlogItemKind: "BUG",
        createdByRole: "QA",
        createdById: "qa_1",
      }),
      true,
    );
    assert.equal(
      canSendBackToBugOwner({
        backlogItemKind: "BUG",
        createdByRole: "PM",
        createdById: "pm_1",
      }),
      false,
    );
  });

  it("strips a copied parent title from the visible task heading", () => {
    assert.equal(
      visibleTaskTitle(
        "พัฒนา · Vendor payout export drops the last row",
        "Vendor payout export drops the last row",
        "งาน",
      ),
      "พัฒนา",
    );
    assert.equal(
      visibleTaskTitle("pm start in todo", "testt", "งาน"),
      "pm start in todo",
    );
    assert.equal(visibleTaskTitle("", "Parent", "งาน"), "งาน");
    assert.equal(visibleTaskTitle(undefined, "Parent", "งาน"), "งาน");
    assert.equal(visibleTaskTitle("พัฒนา", undefined, "งาน"), "พัฒนา");
  });
});

describe("automated task status", () => {
  it("starts a developer task in progress and a QA task in QA", () => {
    assert.equal(defaultTaskStatus("DEV"), "IN_PROGRESS");
    assert.equal(defaultTaskStatus("QA"), "IN_QA");
    assert.equal(resolveCreateTaskStatus("DEV"), "IN_PROGRESS");
    assert.equal(resolveCreateTaskStatus("QA"), "IN_QA");
  });

  it("lets the actor start a task in any board stage", () => {
    for (const status of TASK_STATUS_VALUES) {
      assert.equal(resolveCreateTaskStatus("DEV", status), status);
      assert.equal(resolveCreateTaskStatus("QA", status), status);
    }
  });

  it("rejects an unknown start status", () => {
    assert.throws(
      () => resolveCreateTaskStatus("DEV", "OPEN"),
      /invalid task status/i,
    );
  });

  it("sends a finished developer task to QA", () => {
    assert.equal(nextStatusAfterDevComplete("TODO"), "IN_QA");
    assert.equal(nextStatusAfterDevComplete("IN_PROGRESS"), "IN_QA");
    assert.throws(() => nextStatusAfterDevComplete("IN_QA"), /in progress/i);
    assert.throws(() => nextStatusAfterDevComplete("DONE"), /in progress/i);
  });

  it("allows multi-task and unassigned planning checks without actorTask limit", () => {
    assert.doesNotThrow(() =>
      assertCanCreateTaskBase({
        role: "DEVELOPER",
        projectStatus: "ACTIVE",
        sprintState: null,
      }),
    );
    assert.throws(
      () =>
        assertCanCreateTaskBase({
          role: "DEVELOPER",
          projectStatus: "ACTIVE",
          sprintState: "CLOSED",
        }),
      /closed sprint/i,
    );
    assert.throws(
      () =>
        assertCanCreateTaskBase({
          role: "MANAGEMENT",
          projectStatus: "ACTIVE",
          sprintState: "ACTIVE",
        }),
      /QA, developers, PM, and admins/i,
    );
  });

  it("validates unassigned, assigned, and batch task creation payloads", () => {
    const single = taskCreateSchema.safeParse({
      title: "API endpoint",
      ownerId: null,
      allowMultiple: true,
      status: "TODO",
    });
    assert.equal(single.success, true);

    const batch = taskBatchCreateSchema.safeParse({
      tasks: [
        { title: "Schema", ownerId: null, status: "TODO" },
        { title: "UI", ownerId: "user_123", status: "IN_PROGRESS" },
      ],
    });
    assert.equal(batch.success, true);

    const emptyBatch = taskBatchCreateSchema.safeParse({ tasks: [] });
    assert.equal(emptyBatch.success, false);
  });

  it("enforces claim, release, and assign permissions by role and owner", () => {
    assert.equal(canClaimTask("DEVELOPER", "DEV", null), true);
    assert.equal(canClaimTask("DEVELOPER", "QA", null), false);
    assert.equal(canClaimTask("QA", "QA", null), true);
    assert.equal(canClaimTask("PM", "PM", null), true);
    assert.equal(canClaimTask("ADMIN", "DEV", null), true);
    assert.equal(canClaimTask("DEVELOPER", "DEV", "u_1"), false);
    assert.equal(canClaimTask("MANAGEMENT", "DEV", null), false);

    assert.equal(canReleaseTask("DEVELOPER", "u_1", "u_1"), true);
    assert.equal(canReleaseTask("DEVELOPER", "u_2", "u_1"), false);
    assert.equal(canReleaseTask("PM", "u_2", "u_1"), true);
    assert.equal(canReleaseTask("ADMIN", "u_2", "u_1"), true);
    assert.equal(canReleaseTask("ADMIN", null, "u_1"), false);

    assert.equal(canAssignTask("DEVELOPER", null, "u_1"), true);
    assert.equal(canAssignTask("DEVELOPER", "u_1", "u_1"), true);
    assert.equal(canAssignTask("DEVELOPER", "u_2", "u_1"), false);
    assert.equal(canAssignTask("PM", "u_2", "u_1"), true);
    assert.equal(canAssignTask("ADMIN", "u_2", "u_1"), true);
    assert.equal(canAssignTask("MANAGEMENT", null, "u_1"), false);

    assert.equal(taskUpdateSchema.safeParse({ ownerId: null }).success, true);
    assert.equal(taskUpdateSchema.safeParse({ ownerId: "u_2" }).success, true);
  });
});
