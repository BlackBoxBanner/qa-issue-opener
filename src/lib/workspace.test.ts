import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_PROJECT_KEY,
  DEFAULT_WORKSPACE_ID,
  issueInWorkspaceWhere,
  selectCurrentWorkspace,
  testCaseInWorkspaceWhere,
  workspaceDisplayName,
  workspaceProjectWhere,
} from "./workspace";

describe("selectCurrentWorkspace (PMS-WS-001, PMS-WS-005)", () => {
  it("returns the single seeded workspace", () => {
    const ws = selectCurrentWorkspace([
      { id: DEFAULT_WORKSPACE_ID, name: "QA Issue Opener" },
    ]);
    assert.equal(ws.id, DEFAULT_WORKSPACE_ID);
  });

  it("picks the first row when more than one exists (no switcher)", () => {
    const ws = selectCurrentWorkspace([
      { id: "ws_a", name: "A" },
      { id: "ws_b", name: "B" },
    ]);
    assert.equal(ws.id, "ws_a");
  });

  it("throws when nothing is seeded", () => {
    assert.throws(
      () => selectCurrentWorkspace([]),
      /Workspace is not seeded/,
    );
  });
});

describe("workspaceDisplayName (PMS-WS-004)", () => {
  it("uses org_name when set", () => {
    assert.equal(
      workspaceDisplayName({ name: "QA Issue Opener" }, "Acme"),
      "Acme",
    );
  });

  it("falls back to Workspace.name", () => {
    assert.equal(
      workspaceDisplayName({ name: "QA Issue Opener" }, "  "),
      "QA Issue Opener",
    );
    assert.equal(
      workspaceDisplayName({ name: "QA Issue Opener" }, null),
      "QA Issue Opener",
    );
  });
});

describe("default project key", () => {
  it("is DEFAULT for the seeded project", () => {
    assert.equal(DEFAULT_PROJECT_KEY, "DEFAULT");
  });
});

describe("workspace query filters (PMS-WS-003)", () => {
  it("scopes project children by workspaceId", () => {
    assert.deepEqual(workspaceProjectWhere("ws_a"), {
      project: { workspaceId: "ws_a" },
    });
  });

  it("scopes issues through the migrated BacklogItem with 1-1 `is`", () => {
    assert.deepEqual(issueInWorkspaceWhere("ws_a"), {
      backlogItem: { is: { project: { workspaceId: "ws_a" } } },
    });
  });

  it("keeps unlinked test cases while scoping linked ones", () => {
    const where = testCaseInWorkspaceWhere("ws_a");
    assert.equal(where.OR?.length, 4);
    assert.deepEqual(where.OR?.[3], {
      backlogItemId: null,
      taskId: null,
      issueId: null,
    });
  });
});
