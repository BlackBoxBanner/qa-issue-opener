import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canonicalizeIssueListFilters,
  parseStatusFilterParam,
  toggleFilterToken,
} from "@/lib/issue-list-filters";
import { buildIssueListWhere } from "@/lib/issue-list-where";

describe("parseStatusFilterParam", () => {
  it("parses a single status", () => {
    assert.deepEqual(parseStatusFilterParam("OPEN"), ["OPEN"]);
  });

  it("parses comma-separated statuses and drops unknown tokens", () => {
    assert.deepEqual(parseStatusFilterParam("OPEN,IN_PROGRESS,FAKE"), [
      "OPEN",
      "IN_PROGRESS",
    ]);
  });
});

describe("canonicalizeIssueListFilters", () => {
  it("dedupes and joins valid tokens", () => {
    assert.deepEqual(
      canonicalizeIssueListFilters({
        status: "OPEN,OPEN,IN_PROGRESS",
        area: "BACKEND,FAKE,STOREFRONT",
      }),
      {
        status: "OPEN,IN_PROGRESS",
        area: "BACKEND,STOREFRONT",
        severity: undefined,
        assignee: undefined,
        due: undefined,
      },
    );
  });
});

describe("toggleFilterToken", () => {
  it("adds and removes tokens", () => {
    assert.equal(toggleFilterToken(undefined, "OPEN", true), "OPEN");
    assert.equal(
      toggleFilterToken("OPEN", "IN_PROGRESS", true),
      "OPEN,IN_PROGRESS",
    );
    assert.equal(
      toggleFilterToken("OPEN,IN_PROGRESS", "OPEN", false),
      "IN_PROGRESS",
    );
  });
});

describe("buildIssueListWhere", () => {
  const base = { role: "ADMIN" as const, userId: "user-1" };

  it("uses IN for multiple statuses", () => {
    const where = buildIssueListWhere({
      ...base,
      status: "OPEN,IN_PROGRESS",
    });
    assert.deepEqual(where.status, { in: ["OPEN", "IN_PROGRESS"] });
  });

  it("ORs severity unset with concrete severities", () => {
    const where = buildIssueListWhere({
      ...base,
      severity: "unset,MAJOR",
    });
    assert.ok(Array.isArray(where.AND));
    const and = where.AND as Record<string, unknown>[];
    assert.deepEqual(and[0], {
      OR: [{ severity: null }, { severity: "MAJOR" }],
    });
  });

  it("ORs unassigned with assignee ids", () => {
    const where = buildIssueListWhere({
      ...base,
      assignee: "unassigned,dev-a",
    });
    assert.ok(Array.isArray(where.AND));
    const and = where.AND as Record<string, unknown>[];
    assert.deepEqual(and[0], {
      OR: [{ assigneeId: null }, { assigneeId: "dev-a" }],
    });
  });

  it("ORs multiple due buckets", () => {
    const where = buildIssueListWhere({
      ...base,
      due: "today,week",
    });
    assert.ok(Array.isArray(where.AND));
    const and = where.AND as Record<string, unknown>[];
    const group = and[0] as { OR: unknown[] };
    assert.equal(group.OR.length, 2);
  });

  it("applies default in-flight status for needs-me when status is empty", () => {
    const where = buildIssueListWhere({
      ...base,
      scope: "needs",
    });
    assert.ok(where.OR);
  });

  it("uses explicit status on needs-me without default in-flight OR only", () => {
    const where = buildIssueListWhere({
      ...base,
      scope: "needs",
      status: "RESOLVED",
    });
    assert.equal(where.status, "RESOLVED");
    assert.ok(where.OR);
    const or = where.OR as Record<string, unknown>[];
    assert.equal(or.length, 2);
  });
});
