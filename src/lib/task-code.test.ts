import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatBacklogTaskCode, formatTaskCode, parseTaskCode } from "./task-code";

describe("task codes", () => {
  it("formats sprint sheet IDs as SP{n}-Task-{seq}", () => {
    assert.equal(formatTaskCode(39, 1), "SP39-Task-001");
    assert.equal(formatTaskCode(1, 12), "SP1-Task-012");
  });

  it("formats backlog pre-made task IDs as BL-Task-{seq}", () => {
    assert.equal(formatBacklogTaskCode(1), "BL-Task-001");
    assert.equal(formatBacklogTaskCode(12), "BL-Task-012");
    assert.throws(() => formatBacklogTaskCode(0), /sequence/i);
  });

  it("parses a valid task ID", () => {
    assert.deepEqual(parseTaskCode("SP39-Task-001"), {
      sprintNumber: 39,
      seq: 1,
    });
  });

  it("rejects invalid sprint or sequence numbers", () => {
    assert.throws(() => formatTaskCode(0, 1), /sprint number/i);
    assert.throws(() => formatTaskCode(39, 0), /sequence/i);
    assert.equal(parseTaskCode("SPHD-2026-00020"), null);
  });
});
