import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bangkokParts,
  calendarDateKey,
  calendarDateUtc,
} from "./bangkok-calendar";
import {
  cadenceWindowsToEnsure,
  defaultSprintName,
  defaultSprintWindow,
  nextTuesdayStart,
  numberedSprintName,
  SPRINT_LENGTH_DAYS,
  sprintEndFromStart,
  snapSprintHorizon,
  sprintRangeFromStartDate,
  SprintCadenceError,
} from "./sprint-schedule";

/** Thursday 10:00 Asia/Bangkok. */
const THU_BANGKOK = new Date("2025-12-04T03:00:00.000Z");
/** Monday 23:59 Asia/Bangkok. */
const MON_LATE_BANGKOK = new Date("2025-12-08T16:59:00.000Z");
/** Tuesday 00:00 Asia/Bangkok. */
const TUE_MIDNIGHT_BANGKOK = new Date("2025-12-08T17:00:00.000Z");
/** Tuesday 10:00 Asia/Bangkok. */
const TUE_BANGKOK = new Date("2025-12-09T03:00:00.000Z");
/** Wednesday 10:00 Asia/Bangkok. */
const WED_BANGKOK = new Date("2025-12-10T03:00:00.000Z");

describe("sprint schedule (PMS-SPR-002)", () => {
  it("uses a 14-day default length", () => {
    assert.equal(SPRINT_LENGTH_DAYS, 14);
  });

  it("starts on the upcoming Tuesday from a Thursday (Asia/Bangkok)", () => {
    const start = nextTuesdayStart(THU_BANGKOK);
    assert.equal(calendarDateKey(start), "2025-12-09");
    assert.equal(bangkokParts(start).weekday, 2);
  });

  it("starts today when now is already Tuesday in Asia/Bangkok", () => {
    assert.equal(calendarDateKey(nextTuesdayStart(TUE_BANGKOK)), "2025-12-09");
    assert.equal(
      calendarDateKey(nextTuesdayStart(TUE_MIDNIGHT_BANGKOK)),
      "2025-12-09",
    );
  });

  it("crosses Bangkok midnight: Monday 23:59 still lands on the next Tuesday", () => {
    assert.equal(
      calendarDateKey(nextTuesdayStart(MON_LATE_BANGKOK)),
      "2025-12-09",
    );
  });

  it("from Wednesday, skips to the following Tuesday", () => {
    assert.equal(calendarDateKey(nextTuesdayStart(WED_BANGKOK)), "2025-12-16");
  });

  it("ends on Monday after a 14-day Tuesday start", () => {
    const start = nextTuesdayStart(THU_BANGKOK);
    const end = sprintEndFromStart(start);
    assert.equal(calendarDateKey(end), "2025-12-22");
    assert.equal(bangkokParts(end).weekday, 1);
  });

  it("default window is next Tuesday through the following Monday", () => {
    const window = defaultSprintWindow(THU_BANGKOK);
    assert.equal(calendarDateKey(window.startDate), "2025-12-09");
    assert.equal(calendarDateKey(window.endDate), "2025-12-22");
    assert.equal(defaultSprintName(window.startDate), "Sprint 2025-12-09");
    assert.equal(numberedSprintName(12), "Sprint 12");
  });
});

describe("repeating sprint cadence", () => {
  const cadence = {
    startNumber: 12,
    startDate: calendarDateUtc(2026, 11, 29),
    endDate: calendarDateUtc(2027, 0, 11),
    repeatEveryDays: 14,
  };

  it("repeats Tuesday–Monday boxes every 14 days from the start number", () => {
    const windows = cadenceWindowsToEnsure(
      cadence,
      calendarDateUtc(2026, 11, 24),
      2,
    );
    assert.deepEqual(
      windows.map((row) => ({
        number: row.number,
        start: calendarDateKey(row.startDate),
        end: calendarDateKey(row.endDate),
      })),
      [
        { number: 12, start: "2026-12-29", end: "2027-01-11" },
        { number: 13, start: "2027-01-12", end: "2027-01-25" },
        { number: 14, start: "2027-01-26", end: "2027-02-08" },
      ],
    );
    assert.equal(bangkokParts(windows[0]!.startDate).weekday, 2);
    assert.equal(bangkokParts(windows[0]!.endDate).weekday, 1);
  });

  it("includes past windows through the current sprint plus lookahead", () => {
    const windows = cadenceWindowsToEnsure(
      cadence,
      calendarDateUtc(2027, 0, 20),
      2,
    );
    assert.deepEqual(
      windows.map((row) => row.number),
      [12, 13, 14, 15],
    );
    assert.equal(calendarDateKey(windows[1]!.startDate), "2027-01-12");
    assert.equal(calendarDateKey(windows[1]!.endDate), "2027-01-25");
  });

  it("rejects overlapping repeats and inverted dates", () => {
    assert.throws(
      () =>
        cadenceWindowsToEnsure(
          { ...cadence, endDate: calendarDateUtc(2026, 11, 28) },
          calendarDateUtc(2026, 11, 24),
        ),
      SprintCadenceError,
    );
    assert.throws(
      () =>
        cadenceWindowsToEnsure(
          { ...cadence, repeatEveryDays: 7 },
          calendarDateUtc(2026, 11, 24),
        ),
      SprintCadenceError,
    );
  });

  it("builds the sprint range from the start date and repeat length", () => {
    assert.deepEqual(sprintRangeFromStartDate("2026-12-01", 14), {
      start: "2026-12-01",
      end: "2026-12-14",
    });
    assert.deepEqual(sprintRangeFromStartDate("2026-12-29", 14), {
      start: "2026-12-29",
      end: "2027-01-11",
    });
    assert.equal(sprintRangeFromStartDate("2026-12-01", 0), null);
    assert.equal(sprintRangeFromStartDate("not-a-date", 14), null);
  });

  it("snaps a long date range to whole repeating sprints", () => {
    assert.deepEqual(snapSprintHorizon("2026-12-01", "2027-01-26", 14), {
      start: "2026-12-01",
      end: "2027-02-08",
      firstSprintEnd: "2026-12-14",
      sprintCount: 5,
    });
    assert.deepEqual(snapSprintHorizon("2026-12-01", "2027-01-25", 14), {
      start: "2026-12-01",
      end: "2027-01-25",
      firstSprintEnd: "2026-12-14",
      sprintCount: 4,
    });
    assert.deepEqual(snapSprintHorizon("2026-12-29", "2027-01-11", 14), {
      start: "2026-12-29",
      end: "2027-01-11",
      firstSprintEnd: "2027-01-11",
      sprintCount: 1,
    });
    assert.equal(snapSprintHorizon("2026-12-01", "2026-12-10", 0), null);
  });

  it("creates every sprint that falls in the selected horizon", () => {
    const windows = cadenceWindowsToEnsure(
      {
        ...cadence,
        startDate: calendarDateUtc(2026, 11, 1),
        endDate: calendarDateUtc(2026, 11, 14),
        horizonEndDate: calendarDateUtc(2027, 1, 22),
      },
      calendarDateUtc(2026, 11, 24),
      2,
    );
    assert.deepEqual(
      windows.map((row) => ({
        number: row.number,
        start: calendarDateKey(row.startDate),
        end: calendarDateKey(row.endDate),
      })),
      [
        { number: 12, start: "2026-12-01", end: "2026-12-14" },
        { number: 13, start: "2026-12-15", end: "2026-12-28" },
        { number: 14, start: "2026-12-29", end: "2027-01-11" },
        { number: 15, start: "2027-01-12", end: "2027-01-25" },
        { number: 16, start: "2027-01-26", end: "2027-02-08" },
        { number: 17, start: "2027-02-09", end: "2027-02-22" },
      ],
    );
  });
});
