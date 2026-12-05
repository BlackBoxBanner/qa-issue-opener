import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createIssueFieldError } from "./create-issue-validation";

describe("createIssueFieldError", () => {
  it("requires a scope", () => {
    assert.equal(
      createIssueFieldError({ scope: "", mediaCount: 1, requireMedia: true }),
      "chooseScope",
    );
  });

  it("requires media when the workspace says so", () => {
    assert.equal(
      createIssueFieldError({
        scope: "BACKEND",
        mediaCount: 0,
        requireMedia: true,
      }),
      "addMediaUrl",
    );
  });

  it("allows an empty media list when media is optional", () => {
    assert.equal(
      createIssueFieldError({
        scope: "BACKEND",
        mediaCount: 0,
        requireMedia: false,
      }),
      null,
    );
  });
});
