import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BACKLOG_SEARCH_API,
  backlogListPath,
  backlogListSearchString,
  backlogListWhere,
  backlogSearchWhere,
  backlogStatusHref,
} from "./backlog-list-where";

describe("backlog list filters", () => {
  it("links dashboard status tiles to a status query on /backlog", () => {
    assert.equal(backlogStatusHref("READY_TO_SHIP"), "/backlog?status=READY_TO_SHIP");
  });

  it("preserves status (and kind) across the /backlog index redirect", () => {
    assert.equal(
      backlogListSearchString({ status: "OPEN,FAKE", kind: "BUG" }),
      "?status=OPEN&kind=BUG",
    );
    assert.equal(backlogListSearchString({}), "");
  });

  it("keeps master-backlog sprintId=null unless a status filter is set", () => {
    assert.deepEqual(backlogListWhere({ projectId: "prj_1" }), {
      projectId: "prj_1",
      sprintId: null,
    });
    assert.deepEqual(
      backlogListWhere({
        projectId: "prj_1",
        kind: "BUG",
        statuses: ["IN_PROGRESS"],
      }),
      {
        projectId: "prj_1",
        kind: "BUG",
        status: { in: ["IN_PROGRESS"] },
      },
    );
  });

  it("searches workspace backlog items by title or code", () => {
    assert.deepEqual(backlogSearchWhere("ws_a"), {
      project: { workspaceId: "ws_a" },
    });
    assert.deepEqual(backlogSearchWhere("ws_a", "  login  "), {
      AND: [
        { project: { workspaceId: "ws_a" } },
        {
          OR: [
            { title: { contains: "login", mode: "insensitive" } },
            { code: { contains: "login", mode: "insensitive" } },
          ],
        },
      ],
    });
    assert.equal(BACKLOG_SEARCH_API, "/api/backlog-items");
    assert.equal(
      backlogListPath("prj_1", { status: "OPEN", kind: "PBI" }),
      "/projects/prj_1/backlog?status=OPEN&kind=PBI",
    );
    assert.equal(
      backlogListSearchString({ status: "OPEN", q: " checkout " }),
      "?status=OPEN&q=checkout",
    );
    assert.deepEqual(
      backlogListWhere({ projectId: "prj_1", q: "  iss-001 " }),
      {
        projectId: "prj_1",
        sprintId: null,
        OR: [
          { title: { contains: "iss-001", mode: "insensitive" } },
          { code: { contains: "iss-001", mode: "insensitive" } },
        ],
      },
    );
  });
});
