import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEVELOPER_MY_WORK_STATUSES,
  isDeveloperMyWorkStatus,
  isTaskInQaInbox,
  isUnpulledSprintItem,
  QA_INBOX_STATUS,
} from "./task-work-queues";

describe("task-work-queues", () => {
  it("defines QA inbox as IN_QA only", () => {
    assert.equal(QA_INBOX_STATUS, "IN_QA");
    assert.equal(isTaskInQaInbox("IN_QA"), true);
    assert.equal(isTaskInQaInbox("IN_PROGRESS"), false);
    assert.equal(isTaskInQaInbox("DONE"), false);
  });

  it("defines developer my-work statuses", () => {
    assert.deepEqual([...DEVELOPER_MY_WORK_STATUSES], [
      "TODO",
      "IN_PROGRESS",
      "FAILED_QA",
    ]);
    assert.equal(isDeveloperMyWorkStatus("IN_PROGRESS"), true);
    assert.equal(isDeveloperMyWorkStatus("DONE"), false);
  });

  it("detects unpulled sprint items", () => {
    const active = new Set(["a1"]);
    assert.equal(isUnpulledSprintItem("a1", active), false);
    assert.equal(isUnpulledSprintItem("a2", active), true);
    assert.equal(isUnpulledSprintItem("a2", ["a1"]), true);
  });
});