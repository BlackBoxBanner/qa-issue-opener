import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatIssueCode,
  isIssueCode,
  normalizeIssueLookupValue,
} from "./issue-code";

describe("formatIssueCode", () => {
  it("formats the numeric iss- range", () => {
    assert.equal(formatIssueCode(1), "iss-0001");
    assert.equal(formatIssueCode(42), "iss-0042");
    assert.equal(formatIssueCode(9999), "iss-9999");
  });

  it("starts letter blocks at a001 after iss-9999", () => {
    assert.equal(formatIssueCode(10000), "a001");
    assert.equal(formatIssueCode(10998), "a999");
    assert.equal(formatIssueCode(10999), "A001");
  });

  it("reaches Z999 then two-letter prefixes", () => {
    assert.equal(formatIssueCode(61947), "Z999");
    assert.equal(formatIssueCode(61948), "aa001");
    assert.equal(formatIssueCode(62947), "aA001");
    assert.equal(formatIssueCode(63946), "ab001");
  });

  it("rejects non-positive seq", () => {
    assert.throws(() => formatIssueCode(0), RangeError);
    assert.throws(() => formatIssueCode(-1), RangeError);
    assert.throws(() => formatIssueCode(1.5), RangeError);
  });
});

describe("isIssueCode", () => {
  it("recognizes short codes", () => {
    assert.equal(isIssueCode("iss-0001"), true);
    assert.equal(isIssueCode("a001"), true);
    assert.equal(isIssueCode("A001"), true);
    assert.equal(isIssueCode("aA001"), true);
  });

  it("rejects cuids and other strings", () => {
    assert.equal(isIssueCode("clxyz0123456789abcdefghij"), false);
    assert.equal(isIssueCode("iss-1"), false);
    assert.equal(isIssueCode("hello"), false);
  });
});

describe("normalizeIssueLookupValue", () => {
  it("lowercases the iss-NNNN form and preserves letter-block case", () => {
    assert.equal(normalizeIssueLookupValue("ISS-0042"), "iss-0042");
    assert.equal(normalizeIssueLookupValue("  a001  "), "a001");
    assert.equal(normalizeIssueLookupValue("A001"), "A001");
    assert.equal(normalizeIssueLookupValue("   "), null);
  });
});
