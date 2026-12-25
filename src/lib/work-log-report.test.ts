import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aggregateWorkLogsByPerson,
  formatMinutesAsHours,
  parseWorkLogDateRange,
} from "./work-log-report";

describe("work log report helpers", () => {
  it("parses inclusive Bangkok date bounds", () => {
    const range = parseWorkLogDateRange({
      from: "2026-12-01",
      to: "2026-12-25",
    });
    assert.equal(range.gte?.toISOString(), "2026-11-30T17:00:00.000Z");
    assert.equal(range.lte?.toISOString(), "2026-12-25T16:59:59.999Z");
  });

  it("ignores malformed date strings", () => {
    const range = parseWorkLogDateRange({ from: "bad", to: "2026-1-2" });
    assert.equal(range.gte, undefined);
    assert.equal(range.lte, undefined);
  });

  it("aggregates totals per person sorted by total minutes descending", () => {
    const { totals, byPerson } = aggregateWorkLogsByPerson([
      {
        actorId: "dev1",
        actorName: "Dev One",
        actorRole: "DEVELOPER",
        action: "DEV_HANDOFF",
        effortMinutes: 90,
      },
      {
        actorId: "qa1",
        actorName: "QA One",
        actorRole: "QA",
        action: "QA_PASS",
        effortMinutes: 30,
      },
      {
        actorId: "dev1",
        actorName: "Dev One",
        actorRole: "DEVELOPER",
        action: "DEV_COMPLETE",
        effortMinutes: 30,
      },
      {
        actorId: "pm1",
        actorName: "PM One",
        actorRole: "PM",
        action: "LOG_EFFORT",
        effortMinutes: 15,
      },
    ]);

    assert.equal(totals.totalMinutes, 165);
    assert.equal(totals.devMinutes, 120);
    assert.equal(totals.qaMinutes, 30);
    assert.equal(totals.pmMinutes, 15);
    assert.equal(totals.rounds, 4);
    assert.deepEqual(
      byPerson.map((p) => p.actorId),
      ["dev1", "qa1", "pm1"],
    );
    assert.equal(formatMinutesAsHours(120), "2h");
    assert.equal(formatMinutesAsHours(90), "1.5h");
  });
});
