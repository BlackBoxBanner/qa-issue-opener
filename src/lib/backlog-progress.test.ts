import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  backlogPlanningState,
  countPlannedTasks,
  isParentWorkDone,
  sprintScopedTaskStatuses,
} from "./backlog-progress";

describe("parent work done from child tasks", () => {
  it("is done when at least one task is DONE and none are active", () => {
    assert.equal(isParentWorkDone(["DONE"]), true);
    assert.equal(isParentWorkDone(["DONE", "CANCELLED"]), true);
    assert.equal(isParentWorkDone(["DONE", "DONE"]), true);
  });

  it("is unfinished with no tasks, only cancelled tasks, or any active task", () => {
    assert.equal(isParentWorkDone([]), false);
    assert.equal(isParentWorkDone(["CANCELLED"]), false);
    assert.equal(isParentWorkDone(["DONE", "IN_PROGRESS"]), false);
    assert.equal(isParentWorkDone(["IN_QA"]), false);
    assert.equal(isParentWorkDone(["FAILED_QA"]), false);
    assert.equal(isParentWorkDone(["TODO"]), false);
  });
});

describe("backlog planning state", () => {
  it("is unplanned when the item is not in a sprint", () => {
    assert.equal(
      backlogPlanningState({
        sprintId: null,
        sprintCompletedId: null,
        taskStatuses: [],
      }),
      "unplanned",
    );
  });

  it("is in sprint while child work is still active", () => {
    assert.equal(
      backlogPlanningState({
        sprintId: "spr_1",
        sprintCompletedId: null,
        taskStatuses: ["IN_PROGRESS"],
      }),
      "in_sprint",
    );
  });

  it("is done from child tasks even if the old issue status is unused", () => {
    assert.equal(
      backlogPlanningState({
        sprintId: "spr_1",
        sprintCompletedId: null,
        taskStatuses: ["DONE", "CANCELLED"],
      }),
      "done",
    );
  });

  it("treats sprint-completed items as done", () => {
    assert.equal(
      backlogPlanningState({
        sprintId: "spr_1",
        sprintCompletedId: "spr_1",
        taskStatuses: [],
      }),
      "done",
    );
  });

  it("treats legacy RESOLVED and CLOSED issues as done when no tasks are active", () => {
    assert.equal(
      backlogPlanningState({
        sprintId: null,
        sprintCompletedId: null,
        taskStatuses: [],
        status: "RESOLVED",
      }),
      "done",
    );
    assert.equal(
      backlogPlanningState({
        sprintId: null,
        sprintCompletedId: null,
        taskStatuses: [],
        status: "CLOSED",
      }),
      "done",
    );
    assert.equal(
      backlogPlanningState({
        sprintId: "spr_1",
        sprintCompletedId: null,
        taskStatuses: ["IN_PROGRESS"],
        status: "RESOLVED",
      }),
      "in_sprint",
    );
    assert.equal(
      backlogPlanningState({
        sprintId: null,
        sprintCompletedId: null,
        taskStatuses: [],
        status: "DEPLOY_PENDING",
      }),
      "unplanned",
    );
  });
  it("is ready when not in a sprint but has planned tasks", () => {
    assert.equal(
      backlogPlanningState({
        sprintId: null,
        sprintCompletedId: null,
        taskStatuses: [],
        totalTaskCount: 2,
      }),
      "ready",
    );
    assert.equal(
      backlogPlanningState({
        sprintId: null,
        sprintCompletedId: null,
        taskStatuses: [],
        totalTaskCount: 0,
      }),
      "unplanned",
    );
    assert.equal(
      backlogPlanningState({
        sprintId: "spr_1",
        sprintCompletedId: null,
        taskStatuses: [],
        totalTaskCount: 2,
      }),
      "in_sprint",
    );
    assert.equal(
      backlogPlanningState({
        sprintId: null,
        sprintCompletedId: null,
        taskStatuses: [],
        totalTaskCount: 2,
        status: "RESOLVED",
      }),
      "done",
    );
  });

  it("countPlannedTasks ignores CANCELLED tasks", () => {
    assert.equal(
      countPlannedTasks([
        { status: "TODO" },
        { status: "CANCELLED" },
        { status: "IN_PROGRESS" },
      ]),
      2,
    );
    assert.equal(countPlannedTasks([{ status: "CANCELLED" }]), 0);
  });
});

describe("sprintScopedTaskStatuses", () => {
  it("ignores historical tasks from other sprints", () => {
    const tasks = [
      { sprintId: "spr_1", status: "DONE" },
      { sprintId: "spr_2", status: "IN_PROGRESS" },
    ];
    assert.deepEqual(sprintScopedTaskStatuses("spr_2", null, tasks), [
      "IN_PROGRESS",
    ]);
    assert.deepEqual(sprintScopedTaskStatuses(null, null, tasks), []);
    assert.deepEqual(sprintScopedTaskStatuses(null, "spr_1", tasks), ["DONE"]);
  });
});
