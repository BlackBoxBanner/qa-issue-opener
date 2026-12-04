import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calendarDateUtc } from "@/lib/bangkok-calendar";
import {
  barLayout,
  buildAssigneeLanes,
  buildMonthGrid,
  ganttWindow,
  groupIssuesByDueDate,
  issueBarSpan,
  parseMonthParam,
} from "@/lib/issue-timeline";

const NOW = new Date("2025-12-04T03:00:00.000Z");

describe("issueBarSpan", () => {
  it("returns null with no dates", () => {
    assert.equal(issueBarSpan({ startDate: null, dueDate: null }), null);
  });

  it("uses one-day mark for due only", () => {
    const span = issueBarSpan({ startDate: null, dueDate: "2025-12-10" });
    assert.ok(span);
    assert.equal(span!.start.getTime(), span!.end.getTime());
  });

  it("swaps when due is before start", () => {
    const span = issueBarSpan({
      startDate: "2025-12-15",
      dueDate: "2025-12-10",
    });
    assert.ok(span);
    assert.equal(span!.start.toISOString(), calendarDateUtc(2025, 11, 10).toISOString());
    assert.equal(span!.end.toISOString(), calendarDateUtc(2025, 11, 15).toISOString());
  });

  it("spans start through due", () => {
    const span = issueBarSpan({
      startDate: "2025-12-01",
      dueDate: "2025-12-05",
    });
    assert.ok(span);
    assert.equal(inclusive(span), 5);
  });
});

function inclusive(span: { start: Date; end: Date }) {
  return (
    Math.round((span.end.getTime() - span.start.getTime()) / 86400000) + 1
  );
}

describe("ganttWindow", () => {
  it("defaults to current week when no dated issues", () => {
    const w = ganttWindow([], NOW);
    assert.ok(w.totalDays >= 7);
  });

  it("snaps to weeks and includes today", () => {
    const w = ganttWindow(
      [{ startDate: "2025-12-01", dueDate: "2025-12-20" }],
      NOW,
    );
    assert.equal(w.rangeStart.getUTCDay(), 1);
    assert.equal(w.rangeEnd.getUTCDay(), 0);
    assert.ok(w.rangeStart.getTime() <= calendarDateUtc(2025, 11, 4).getTime());
    assert.ok(w.rangeEnd.getTime() >= calendarDateUtc(2025, 11, 20).getTime());
  });
});

describe("barLayout", () => {
  it("computes percentage width inside range", () => {
    const rangeStart = calendarDateUtc(2025, 11, 1);
    const layout = barLayout(
      {
        start: calendarDateUtc(2025, 11, 2),
        end: calendarDateUtc(2025, 11, 4),
      },
      rangeStart,
      7,
    );
    assert.ok(layout);
    assert.equal(layout!.leftPct, (1 / 7) * 100);
    assert.equal(layout!.widthPct, (3 / 7) * 100);
  });
});

describe("buildMonthGrid", () => {
  it("starts on Monday and includes padding days", () => {
    const grid = buildMonthGrid(2025, 11);
    assert.ok(grid.length >= 28);
    const first = parseCalendarKey(grid[0]!.dateKey);
    assert.equal(first.getUTCDay(), 1);
  });
});

function parseCalendarKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return calendarDateUtc(y, m - 1, d);
}

describe("groupIssuesByDueDate", () => {
  it("groups by due date only", () => {
    const map = groupIssuesByDueDate([
      { id: "a", dueDate: "2025-12-01" },
      { id: "b", dueDate: "2025-12-01" },
      { id: "c", dueDate: null },
    ]);
    assert.equal(map.get("2025-12-01")?.length, 2);
    assert.equal(map.has("null"), false);
  });
});

describe("buildAssigneeLanes", () => {
  it("sorts named lanes and puts unassigned last", () => {
    const lanes = buildAssigneeLanes(
      [
        {
          assigneeId: "b",
          assignee: { name: "Zoe" },
        },
        {
          assigneeId: "a",
          assignee: { name: "Amy" },
        },
        {
          assigneeId: null,
          assignee: null,
        },
      ],
      "Unassigned",
    );
    assert.equal(lanes.length, 3);
    assert.equal(lanes[0]!.assigneeName, "Amy");
    assert.equal(lanes[1]!.assigneeName, "Zoe");
    assert.equal(lanes[2]!.assigneeId, null);
  });
});

describe("parseMonthParam", () => {
  it("parses YYYY-MM", () => {
    assert.deepEqual(parseMonthParam("2025-03", NOW), { year: 2025, month: 2 });
  });

  it("falls back to Bangkok today month", () => {
    assert.deepEqual(parseMonthParam(undefined, NOW), { year: 2025, month: 11 });
  });
});