import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarDateUtc,
} from "@/lib/bangkok-calendar";
import {
  dueBucketForDate,
  dueDateForBucket,
  isCalendarDateOverdue,
  isIssueOverdue,
} from "@/lib/due-buckets";

/** Fixed instant: 2025-12-04 10:00 Asia/Bangkok (03:00 UTC). */
const NOW = new Date("2025-12-04T03:00:00.000Z");

describe("isIssueOverdue", () => {
  it("marks past due open issues overdue", () => {
    const due = calendarDateUtc(2025, 11, 3);
    assert.equal(isIssueOverdue(due, "OPEN", NOW), true);
  });

  it("does not mark resolved issues overdue", () => {
    const due = calendarDateUtc(2025, 11, 1);
    assert.equal(isIssueOverdue(due, "RESOLVED", NOW), false);
  });

  it("does not mark a due-today calendar string overdue", () => {
    assert.equal(isCalendarDateOverdue("2025-12-04", "OPEN", NOW), false);
    assert.equal(isCalendarDateOverdue("2025-12-03", "OPEN", NOW), true);
    assert.equal(isCalendarDateOverdue(null, "OPEN", NOW), false);
  });
});

describe("dueBucketForDate", () => {
  it("classifies today and week buckets", () => {
    const today = calendarDateUtc(2025, 11, 4);
    assert.equal(dueBucketForDate(today, "OPEN", NOW), "today");

    const friday = calendarDateUtc(2025, 11, 5);
    assert.equal(dueBucketForDate(friday, "OPEN", NOW), "week");

    const nextMon = calendarDateUtc(2025, 11, 8);
    assert.equal(dueBucketForDate(nextMon, "OPEN", NOW), "later");
  });
});

describe("dueDateForBucket", () => {
  it("maps drop targets to calendar dates", () => {
    assert.equal(
      dueDateForBucket("today", NOW)?.toISOString().slice(0, 10),
      "2025-12-04",
    );
    assert.equal(
      dueDateForBucket("week", NOW)?.toISOString().slice(0, 10),
      "2025-12-07",
    );
    assert.equal(
      dueDateForBucket("later", NOW)?.toISOString().slice(0, 10),
      "2025-12-08",
    );
    assert.equal(dueDateForBucket("none", NOW), null);
  });
});