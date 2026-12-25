import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chatCreateData,
  chatMessageWhere,
  messageBelongsToThread,
  notificationHref,
} from "./chat-thread";

describe("chatMessageWhere (PMS-ADM-005)", () => {
  it("lists issue threads by issueId", () => {
    assert.deepEqual(chatMessageWhere({ kind: "issue", issueId: "iss1" }), {
      issueId: "iss1",
    });
  });

  it("lists task threads by taskId", () => {
    assert.deepEqual(chatMessageWhere({ kind: "task", taskId: "tsk1" }), {
      taskId: "tsk1",
    });
  });

  it("unions backlog messages with legacy issue chat when issueId is set", () => {
    assert.deepEqual(
      chatMessageWhere({
        kind: "backlog_item",
        backlogItemId: "bli1",
        issueId: "iss1",
      }),
      {
        OR: [{ backlogItemId: "bli1" }, { issueId: "iss1" }],
      },
    );
  });

  it("lists only backlogItemId when there is no linked issue", () => {
    assert.deepEqual(
      chatMessageWhere({ kind: "backlog_item", backlogItemId: "bli1" }),
      { backlogItemId: "bli1" },
    );
  });
});

describe("messageBelongsToThread", () => {
  it("accepts a legacy issue message on a migrated backlog item", () => {
    assert.equal(
      messageBelongsToThread(
        { issueId: "iss1", backlogItemId: null, taskId: null },
        { kind: "backlog_item", backlogItemId: "bli1", issueId: "iss1" },
      ),
      true,
    );
  });

  it("rejects a message from another thread", () => {
    assert.equal(
      messageBelongsToThread(
        { issueId: null, backlogItemId: "other", taskId: null },
        { kind: "backlog_item", backlogItemId: "bli1" },
      ),
      false,
    );
  });
});

describe("chatCreateData", () => {
  it("writes new backlog chat onto backlogItemId, not issueId", () => {
    assert.deepEqual(
      chatCreateData(
        { kind: "backlog_item", backlogItemId: "bli1", issueId: "iss1" },
        "user1",
        "hello",
      ),
      { authorId: "user1", body: "hello", backlogItemId: "bli1" },
    );
  });
});

describe("notificationHref", () => {
  it("prefers task, then ticket, then backlog, then issue", () => {
    assert.equal(notificationHref({ task: { id: "t" } }), "/tasks/t");
    assert.equal(notificationHref({ ticket: { id: "k" } }), "/tickets/k");
    assert.equal(
      notificationHref({ backlogItem: { id: "b" } }),
      "/backlog/b",
    );
    assert.equal(notificationHref({ issue: { id: "i" } }), "/issues/i");
    assert.equal(notificationHref({}), "/");
  });
});
