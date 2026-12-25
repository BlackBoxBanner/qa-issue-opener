import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { ServiceError } from "./services/errors";
import { ISSUE_WRITES_GONE, issueWritesGoneError } from "./issue-writes";

describe("issue writes deprecation (PMS-BL cutover, Phase 9)", () => {
  it("returns HTTP 410 with a pointer to tickets and backlog items", () => {
    const error = issueWritesGoneError();
    assert.ok(error instanceof ServiceError);
    assert.equal(error.status, 410);
    assert.equal(error.message, ISSUE_WRITES_GONE);
    assert.match(error.message, /\/api\/tickets/);
    assert.match(error.message, /\/api\/backlog-items/);
  });

  it("does not PATCH or DELETE /api/issues from the unused issue-detail client", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(
      join(here, "../features/issues/issue-detail-client.tsx"),
      "utf8",
    );
    assert.equal(src.includes("/api/issues/"), false);
    assert.match(src, /ISSUE_WRITES_GONE/);
  });
});
