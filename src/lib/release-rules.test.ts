import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canManageReleases,
  canViewReleases,
} from "./permissions";
import {
  RELEASE_STATUS_VALUES,
  ReleaseRuleError,
  assertCanAssignRelease,
  assertReleaseTransition,
  canAssignWorkToRelease,
  canTransitionRelease,
  hasSprintTraceability,
  isBacklogItemReleaseEligible,
  isReleaseAssignable,
  isShippedItemTraceable,
  isTaskReleaseEligible,
  releaseAssignmentStamps,
  type ReleaseStatus,
} from "./release-rules";
import type { AppRole } from "./types";

const ALL_ROLES: AppRole[] = [
  "MANAGEMENT",
  "QA",
  "DEVELOPER",
  "PM",
  "ADMIN",
];

const baseRelease = {
  id: "rel_1",
  projectId: "prj_1",
  status: "PLANNED" as ReleaseStatus,
};

const doneTask = {
  kind: "task" as const,
  id: "tsk_1",
  backlogItemId: "bli_1",
  projectId: "prj_1",
  status: "DONE",
  sprintId: "spr_1",
  sprintCompletedId: null as string | null,
  itemKind: "PBI" as const,
  itemStatus: "IN_PROGRESS",
  hasDoneTask: true,
};

describe("release permissions (PMS-REL-004)", () => {
  it("lets any authenticated role view releases", () => {
    for (const role of ALL_ROLES) {
      assert.equal(canViewReleases(role), true);
    }
  });

  it("lets only PM and ADMIN create releases and assign completed work", () => {
    assert.equal(canManageReleases("PM"), true);
    assert.equal(canManageReleases("ADMIN"), true);
    assert.equal(canManageReleases("QA"), false);
    assert.equal(canManageReleases("DEVELOPER"), false);
    assert.equal(canManageReleases("MANAGEMENT"), false);
  });
});

describe("release states (PMS-REL-001)", () => {
  it("supports PLANNED, SHIPPED, CANCELLED", () => {
    assert.deepEqual([...RELEASE_STATUS_VALUES], [
      "PLANNED",
      "SHIPPED",
      "CANCELLED",
    ]);
  });

  it("allows PLANNED → SHIPPED and PLANNED → CANCELLED", () => {
    assert.equal(canTransitionRelease("PLANNED", "SHIPPED"), true);
    assert.equal(canTransitionRelease("PLANNED", "CANCELLED"), true);
    assert.equal(canTransitionRelease("SHIPPED", "CANCELLED"), true);
  });

  it("rejects illegal hops", () => {
    assert.equal(canTransitionRelease("CANCELLED", "PLANNED"), false);
    assert.equal(canTransitionRelease("CANCELLED", "SHIPPED"), false);
    assert.equal(canTransitionRelease("SHIPPED", "PLANNED"), false);
    assert.equal(canTransitionRelease("PLANNED", "PLANNED"), false);
    assert.throws(
      () => assertReleaseTransition("CANCELLED", "SHIPPED"),
      ReleaseRuleError,
    );
  });

  it("allows assigning work only to PLANNED or SHIPPED releases", () => {
    assert.equal(isReleaseAssignable("PLANNED"), true);
    assert.equal(isReleaseAssignable("SHIPPED"), true);
    assert.equal(isReleaseAssignable("CANCELLED"), false);
    assert.equal(canAssignWorkToRelease("PLANNED"), true);
    assert.equal(canAssignWorkToRelease("CANCELLED"), false);
  });
});

describe("release assignment eligibility (PMS-REL-002)", () => {
  it("allows only DONE tasks", () => {
    assert.equal(isTaskReleaseEligible("DONE"), true);
    for (const status of [
      "TODO",
      "IN_PROGRESS",
      "IN_QA",
      "FAILED_QA",
      "CANCELLED",
    ] as const) {
      assert.equal(isTaskReleaseEligible(status), false, status);
    }
  });

  it("requires a DONE task for PBI (QA pass before release-complete)", () => {
    assert.equal(
      isBacklogItemReleaseEligible({
        kind: "PBI",
        status: "RESOLVED",
        hasDoneTask: false,
      }),
      false,
    );
    assert.equal(
      isBacklogItemReleaseEligible({
        kind: "PBI",
        status: "IN_PROGRESS",
        hasDoneTask: true,
      }),
      true,
    );
  });

  it("requires a DONE task for BUG items; old RESOLVED status is not enough", () => {
    assert.equal(
      isBacklogItemReleaseEligible({
        kind: "BUG",
        status: "RESOLVED",
        hasDoneTask: false,
      }),
      false,
    );
    assert.equal(
      isBacklogItemReleaseEligible({
        kind: "BUG",
        status: "OPEN",
        hasDoneTask: true,
      }),
      true,
    );
    assert.equal(
      isBacklogItemReleaseEligible({
        kind: "BUG",
        status: "OPEN",
        hasDoneTask: false,
      }),
      false,
    );
  });
});

describe("sprint + release traceability (PMS-REL-003)", () => {
  it("requires an active or completed sprint on shipped work", () => {
    assert.equal(hasSprintTraceability("spr_1", null), true);
    assert.equal(hasSprintTraceability(null, "spr_closed"), true);
    assert.equal(hasSprintTraceability(null, null), false);
  });

  it("treats an item as shipped only with sprint and release", () => {
    assert.equal(
      isShippedItemTraceable({
        sprintId: "spr_1",
        sprintCompletedId: null,
        releaseId: "rel_1",
      }),
      true,
    );
    assert.equal(
      isShippedItemTraceable({
        sprintId: null,
        sprintCompletedId: "spr_1",
        releaseId: "rel_1",
      }),
      true,
    );
    assert.equal(
      isShippedItemTraceable({
        sprintId: "spr_1",
        sprintCompletedId: null,
        releaseId: null,
      }),
      false,
    );
    assert.equal(
      isShippedItemTraceable({
        sprintId: null,
        sprintCompletedId: null,
        releaseId: "rel_1",
      }),
      false,
    );
  });
});

describe("assertCanAssignRelease (PMS-REL-002–004)", () => {
  it("assigns a DONE task that belongs to the release project and a sprint", () => {
    assertCanAssignRelease({
      role: "PM",
      projectStatus: "ACTIVE",
      release: baseRelease,
      target: doneTask,
    });
    assertCanAssignRelease({
      role: "ADMIN",
      projectStatus: "ACTIVE",
      release: baseRelease,
      target: doneTask,
    });
  });

  it("rejects non-PM/ADMIN actors", () => {
    for (const role of ALL_ROLES.filter((r) => r !== "PM" && r !== "ADMIN")) {
      assert.throws(
        () =>
          assertCanAssignRelease({
            role,
            projectStatus: "ACTIVE",
            release: baseRelease,
            target: doneTask,
          }),
        (error: unknown) => {
          assert.ok(error instanceof ReleaseRuleError);
          assert.match(error.message, /only pm and admin/i);
          return true;
        },
        role,
      );
    }
  });

  it("rejects incomplete tasks", () => {
    assert.throws(
      () =>
        assertCanAssignRelease({
          role: "PM",
          projectStatus: "ACTIVE",
          release: baseRelease,
          target: { ...doneTask, status: "IN_QA" },
        }),
      (error: unknown) => {
        assert.ok(error instanceof ReleaseRuleError);
        assert.match(error.message, /done/i);
        return true;
      },
    );
  });

  it("rejects a cancelled release", () => {
    assert.throws(
      () =>
        assertCanAssignRelease({
          role: "PM",
          projectStatus: "ACTIVE",
          release: { ...baseRelease, status: "CANCELLED" },
          target: doneTask,
        }),
      (error: unknown) => {
        assert.ok(error instanceof ReleaseRuleError);
        assert.match(error.message, /cancelled/i);
        return true;
      },
    );
  });

  it("rejects work from another project", () => {
    assert.throws(
      () =>
        assertCanAssignRelease({
          role: "PM",
          projectStatus: "ACTIVE",
          release: baseRelease,
          target: { ...doneTask, projectId: "prj_other" },
        }),
      (error: unknown) => {
        assert.ok(error instanceof ReleaseRuleError);
        assert.match(error.message, /same project/i);
        return true;
      },
    );
  });

  it("rejects work without sprint traceability", () => {
    assert.throws(
      () =>
        assertCanAssignRelease({
          role: "PM",
          projectStatus: "ACTIVE",
          release: baseRelease,
          target: { ...doneTask, sprintId: null, sprintCompletedId: null },
        }),
      (error: unknown) => {
        assert.ok(error instanceof ReleaseRuleError);
        assert.match(error.message, /sprint/i);
        return true;
      },
    );
  });

  it("rejects archived projects", () => {
    assert.throws(
      () =>
        assertCanAssignRelease({
          role: "PM",
          projectStatus: "ARCHIVED",
          release: baseRelease,
          target: doneTask,
        }),
      (error: unknown) => {
        assert.ok(error instanceof ReleaseRuleError);
        assert.match(error.message, /archived/i);
        return true;
      },
    );
  });

  it("assigns a completed backlog item with sprint completed", () => {
    assertCanAssignRelease({
      role: "PM",
      projectStatus: "ACTIVE",
      release: { ...baseRelease, status: "SHIPPED" },
      target: {
        kind: "backlog_item",
        id: "bli_1",
        backlogItemId: "bli_1",
        projectId: "prj_1",
        status: "RESOLVED",
        sprintId: null,
        sprintCompletedId: "spr_closed",
        itemKind: "BUG",
        itemStatus: "RESOLVED",
        hasDoneTask: true,
      },
    });
  });

  it("rejects a BUG without a DONE task even if the old issue status is RESOLVED", () => {
    assert.throws(
      () =>
        assertCanAssignRelease({
          role: "PM",
          projectStatus: "ACTIVE",
          release: { ...baseRelease, status: "SHIPPED" },
          target: {
            kind: "backlog_item",
            id: "bli_1",
            backlogItemId: "bli_1",
            projectId: "prj_1",
            status: "RESOLVED",
            sprintId: null,
            sprintCompletedId: "spr_closed",
            itemKind: "BUG",
            itemStatus: "RESOLVED",
            hasDoneTask: false,
          },
        }),
      (error: unknown) => {
        assert.ok(error instanceof ReleaseRuleError);
        assert.match(error.message, /complete|done/i);
        return true;
      },
    );
  });

  it("rejects a PBI without a DONE task", () => {
    assert.throws(
      () =>
        assertCanAssignRelease({
          role: "PM",
          projectStatus: "ACTIVE",
          release: baseRelease,
          target: {
            kind: "backlog_item",
            id: "bli_pbi",
            backlogItemId: "bli_pbi",
            projectId: "prj_1",
            status: "RESOLVED",
            sprintId: "spr_1",
            sprintCompletedId: null,
            itemKind: "PBI",
            itemStatus: "RESOLVED",
            hasDoneTask: false,
          },
        }),
      (error: unknown) => {
        assert.ok(error instanceof ReleaseRuleError);
        assert.match(error.message, /qa pass|done task/i);
        return true;
      },
    );
  });
});

describe("release assignment stamps", () => {
  it("stamps the DONE task and its backlog item", () => {
    assert.deepEqual(
      releaseAssignmentStamps({
        kind: "task",
        taskId: "tsk_1",
        backlogItemId: "bli_1",
        doneTaskIds: ["tsk_1"],
      }),
      { taskIds: ["tsk_1"], backlogItemId: "bli_1" },
    );
  });

  it("stamps a backlog item and every DONE task on it", () => {
    assert.deepEqual(
      releaseAssignmentStamps({
        kind: "backlog_item",
        backlogItemId: "bli_1",
        doneTaskIds: ["tsk_1", "tsk_2"],
      }),
      { taskIds: ["tsk_1", "tsk_2"], backlogItemId: "bli_1" },
    );
  });
});
