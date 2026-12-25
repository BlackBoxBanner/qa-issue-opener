import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { testCasePrefillFromBacklog } from "./test-case-prefill";

describe("testCasePrefillFromBacklog", () => {
  it("uses bug expected result", () => {
    const out = testCasePrefillFromBacklog({
      title: "Login fails",
      kind: "BUG",
      expectedResult: "User sees dashboard",
    });
    assert.equal(out.title, "Login fails");
    assert.equal(out.expectedResult, "User sees dashboard");
  });

  it("uses PBI functional requirements for expected", () => {
    const out = testCasePrefillFromBacklog({
      title: "Export CSV",
      kind: "PBI",
      functionalRequirements: "Download includes all columns",
    });
    assert.equal(out.expectedResult, "Download includes all columns");
  });
});