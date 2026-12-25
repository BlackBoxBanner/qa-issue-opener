import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canPlanSprint, canViewSprints } from "./permissions";
import {
  assertCanActivateSprint,
  assertCloseDisposition,
  assertSprintTransition,
  canAssignItemsToSprint,
  canTransitionSprint,
  closeSprintItemPatches,
  hasActiveSprintConflict,
  isSprintWorkComplete,
  SPRINT_STATE_VALUES,
  SprintRuleError,
  type SprintState,
} from "./sprint-rules";
import type { AppRole } from "./types";

const ALL_ROLES: AppRole[] = ["MANAGEMENT", "QA", "DEVELOPER", "PM", "ADMIN"];

describe("sprint permissions (PMS-SPR-004)", () => {
  it("lets any authenticated role view sprints", () => {
    for (const role of ALL_ROLES) {
      assert.equal(canViewSprints(role), true);
    }
  });

  it("lets only PM and ADMIN plan sprints", () => {
    assert.equal(canPlanSprint("PM"), true);
    assert.equal(canPlanSprint("ADMIN"), true);
    assert.equal(canPlanSprint("QA"), false);
    assert.equal(canPlanSprint("DEVELOPER"), false);
    assert.equal(canPlanSprint("MANAGEMENT"), false);
  });
});

describe("sprint states (PMS-SPR-001)", () => {
  it("supports PLANNED, ACTIVE, CLOSED", () => {
    assert.deepEqual([...SPRINT_STATE_VALUES], ["PLANNED", "ACTIVE", "CLOSED"]);
  });

  it("allows PLANNED → ACTIVE and ACTIVE → CLOSED", () => {
    assert.equal(canTransitionSprint("PLANNED", "ACTIVE"), true);
    assert.equal(canTransitionSprint("ACTIVE", "CLOSED"), true);
    assert.equal(canTransitionSprint("PLANNED", "CLOSED"), true);
  });

  it("rejects illegal hops", () => {
    assert.equal(canTransitionSprint("CLOSED", "ACTIVE"), false);
    assert.equal(canTransitionSprint("CLOSED", "PLANNED"), false);
    assert.equal(canTransitionSprint("ACTIVE", "PLANNED"), false);
    assert.equal(canTransitionSprint("PLANNED", "PLANNED"), false);
    assert.throws(
      () => assertSprintTransition("CLOSED", "ACTIVE"),
      SprintRuleError,
    );
  });

  it("allows add/remove items only on PLANNED or ACTIVE sprints", () => {
    assert.equal(canAssignItemsToSprint("PLANNED"), true);
    assert.equal(canAssignItemsToSprint("ACTIVE"), true);
    assert.equal(canAssignItemsToSprint("CLOSED"), false);
  });
});

describe("one active sprint per project (PMS-SPR-003)", () => {
  it("allows activating when the project has no active sprint", () => {
    assert.equal(hasActiveSprintConflict(null, "spr_b"), false);
    assertCanActivateSprint(null, "spr_b");
  });

  it("allows no-op when the same sprint is already active", () => {
    assert.equal(hasActiveSprintConflict("spr_a", "spr_a"), false);
  });

  it("rejects a second active sprint on the same project", () => {
    assert.equal(hasActiveSprintConflict("spr_a", "spr_b"), true);
    assert.throws(
      () => assertCanActivateSprint("spr_a", "spr_b"),
      (error: unknown) => {
        assert.ok(error instanceof SprintRuleError);
        assert.match(error.message, /already has an active sprint/i);
        return true;
      },
    );
  });
});

describe("close sprint unfinished handling (PMS-SPR-005, PMS-SPR-006)", () => {
  const items = [
    { id: "done", taskStatuses: ["DONE"] },
    { id: "open", taskStatuses: [] as string[] },
    { id: "wip", taskStatuses: ["IN_PROGRESS"] },
  ];

  it("treats parent work as complete from child tasks, not issue status", () => {
    assert.equal(isSprintWorkComplete(["DONE"]), true);
    assert.equal(isSprintWorkComplete(["DONE", "CANCELLED"]), true);
    assert.equal(isSprintWorkComplete([]), false);
    assert.equal(isSprintWorkComplete(["IN_PROGRESS"]), false);
    assert.equal(isSprintWorkComplete(["DONE", "IN_QA"]), false);
  });

  it("records sprintCompletedId on completed items and returns unfinished to master backlog", () => {
    const patches = closeSprintItemPatches(items, "spr_1", { kind: "backlog" });
    assert.deepEqual(patches, [
      {
        id: "done",
        sprintId: "spr_1",
        sprintCompletedId: "spr_1",
      },
      { id: "open", sprintId: null, sprintCompletedId: null },
      { id: "wip", sprintId: null, sprintCompletedId: null },
    ]);
  });

  it("moves unfinished items to a planned sprint", () => {
    const patches = closeSprintItemPatches(items, "spr_1", {
      kind: "planned_sprint",
      targetSprintId: "spr_2",
    });
    assert.equal(patches[0]?.sprintCompletedId, "spr_1");
    assert.equal(patches[1]?.sprintId, "spr_2");
    assert.equal(patches[1]?.sprintCompletedId, null);
    assert.equal(patches[2]?.sprintId, "spr_2");
  });

  it("requires a PLANNED sprint in the same project for planned_sprint disposition", () => {
    assertCloseDisposition(
      { kind: "planned_sprint", targetSprintId: "spr_2" },
      { id: "spr_2", state: "PLANNED", projectId: "prj_a" },
      "prj_a",
      "spr_1",
    );
    assert.throws(
      () =>
        assertCloseDisposition(
          { kind: "planned_sprint", targetSprintId: "spr_2" },
          { id: "spr_2", state: "ACTIVE", projectId: "prj_a" },
          "prj_a",
          "spr_1",
        ),
      SprintRuleError,
    );
    assert.throws(
      () =>
        assertCloseDisposition(
          { kind: "planned_sprint", targetSprintId: "spr_2" },
          { id: "spr_2", state: "PLANNED", projectId: "prj_b" },
          "prj_a",
          "spr_1",
        ),
      SprintRuleError,
    );
    assert.throws(
      () =>
        assertCloseDisposition(
          { kind: "planned_sprint", targetSprintId: "spr_1" },
          { id: "spr_1", state: "PLANNED", projectId: "prj_a" },
          "prj_a",
          "spr_1",
        ),
      SprintRuleError,
    );
  });

  it("accepts backlog disposition without a target sprint", () => {
    assertCloseDisposition({ kind: "backlog" }, null, "prj_a", "spr_1");
  });
});

describe("sprint transition table completeness", () => {
  it("covers every state pair explicitly", () => {
    const allowed = new Set([
      "PLANNED->ACTIVE",
      "PLANNED->CLOSED",
      "ACTIVE->CLOSED",
    ]);
    for (const from of SPRINT_STATE_VALUES) {
      for (const to of SPRINT_STATE_VALUES) {
        const key = `${from}->${to}`;
        assert.equal(
          canTransitionSprint(from as SprintState, to as SprintState),
          allowed.has(key),
          key,
        );
      }
    }
  });
});
