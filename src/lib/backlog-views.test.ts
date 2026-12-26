import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildBacklogLanes,
  compareBacklogItems,
  groupBacklogItems,
  parseBacklogGroupBy,
  parseBacklogLaneBy,
  parseBacklogPlanningFilter,
  parseBacklogSort,
  parseBacklogView,
  type GroupableBacklogItem,
  type SortableBacklogItem,
} from "./backlog-views";

type Fixture = GroupableBacklogItem & SortableBacklogItem & { id: string };

const ITEMS: Fixture[] = [
  {
    id: "1",
    code: "ISS-002",
    rank: 2,
    kind: "PBI",
    status: "OPEN",
    severity: "LOW",
    storyPoints: 5,
    epicId: "ep_a",
    sprintId: null,
    sprintCompletedId: null,
    release: { id: "rel_1", name: "v1.0", releaseDate: "2026-01-10", status: "PLANNED" },
    taskStatuses: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-05T00:00:00.000Z",
  },
  {
    id: "2",
    code: "ISS-001",
    rank: 1,
    kind: "BUG",
    status: "IN_PROGRESS",
    severity: "BLOCKER",
    storyPoints: null,
    epicId: null,
    sprintId: "sp_1",
    sprintCompletedId: null,
    release: null,
    taskStatuses: ["IN_PROGRESS"],
    createdAt: "2026-01-03T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
  {
    id: "3",
    code: "ISS-003",
    rank: 3,
    kind: "PBI",
    status: "RESOLVED",
    severity: null,
    storyPoints: 3,
    epicId: "ep_a",
    sprintId: null,
    sprintCompletedId: "sp_0",
    release: { id: "rel_1", name: "v1.0", releaseDate: "2026-01-10", status: "PLANNED" },
    taskStatuses: ["DONE"],
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-04T00:00:00.000Z",
  },
];

describe("backlog-views parsers", () => {
  it("parses valid params and falls back cleanly on unknown values", () => {
    assert.equal(parseBacklogView("board"), "board");
    assert.equal(parseBacklogView("lanes"), "lanes");
    assert.equal(parseBacklogView("bogus"), "table");
    assert.equal(parseBacklogGroupBy("epic"), "epic");
    assert.equal(parseBacklogGroupBy("unknown"), "none");
    assert.equal(parseBacklogPlanningFilter("in_sprint"), "in_sprint");
    assert.equal(parseBacklogPlanningFilter("nope"), undefined);
    assert.equal(parseBacklogSort("severity"), "severity");
    assert.equal(parseBacklogSort("weird"), "rank");
    assert.equal(parseBacklogLaneBy("release"), "release");
    assert.equal(parseBacklogLaneBy("invalid"), "sprint");
  });
});

describe("compareBacklogItems", () => {
  it("orders deterministically by rank, severity, points, updated, created, and code", () => {
    const byRank = [...ITEMS].sort((a, b) => compareBacklogItems(a, b, "rank"));
    assert.deepEqual(byRank.map((i) => i.id), ["2", "1", "3"]);

    const bySeverity = [...ITEMS].sort((a, b) => compareBacklogItems(a, b, "severity"));
    assert.deepEqual(bySeverity.map((i) => i.id), ["2", "1", "3"]);

    const byPoints = [...ITEMS].sort((a, b) => compareBacklogItems(a, b, "points"));
    assert.deepEqual(byPoints.map((i) => i.id), ["1", "3", "2"]);

    const byUpdated = [...ITEMS].sort((a, b) => compareBacklogItems(a, b, "updated"));
    assert.deepEqual(byUpdated.map((i) => i.id), ["1", "3", "2"]);

    const byCreated = [...ITEMS].sort((a, b) => compareBacklogItems(a, b, "created"));
    assert.deepEqual(byCreated.map((i) => i.id), ["2", "3", "1"]);

    const byCode = [...ITEMS].sort((a, b) => compareBacklogItems(a, b, "code"));
    assert.deepEqual(byCode.map((i) => i.id), ["2", "1", "3"]);
  });
});

describe("groupBacklogItems", () => {
  it("groups by epic with 'No epic' last and computes story point subtotals", () => {
    const groups = groupBacklogItems(ITEMS, "epic", {
      epics: [{ id: "ep_a", title: "Alpha", status: "OPEN" }],
      labels: { noEpic: "No epic" },
    });
    assert.deepEqual(
      groups.map((g) => ({
        key: g.key,
        label: g.label,
        count: g.items.length,
        points: g.pointsSum,
        isFallback: g.isFallback,
      })),
      [
        { key: "ep_a", label: "Alpha", count: 2, points: 8, isFallback: false },
        { key: "none", label: "No epic", count: 1, points: 0, isFallback: true },
      ],
    );
  });

  it("groups by planning state, status, and severity", () => {
    const planning = groupBacklogItems(ITEMS, "planning");
    assert.deepEqual(planning.map((g) => g.key), ["unplanned", "in_sprint", "done"]);

    const status = groupBacklogItems(ITEMS, "status");
    assert.deepEqual(status.map((g) => g.key), ["OPEN", "IN_PROGRESS", "RESOLVED"]);

    const severity = groupBacklogItems(ITEMS, "severity", {
      labels: { severityUnset: "Unset" },
    });
    assert.deepEqual(severity.map((g) => g.key), ["BLOCKER", "LOW", "unset"]);
  });
});

describe("buildBacklogLanes", () => {
  it("builds sprint lanes with unplanned first and active sprint next", () => {
    const lanes = buildBacklogLanes(ITEMS, "sprint", {
      sprints: [
        { id: "sp_1", name: "Sprint 1", number: 1, state: "ACTIVE" },
        { id: "sp_0", name: "Sprint 0", number: 0, state: "CLOSED" },
      ],
    });
    assert.deepEqual(lanes.map((l) => l.key), ["unplanned", "sp_1"]);
    assert.equal(lanes[0]?.items.length, 2);
    assert.equal(lanes[0]?.pointsSum, 8);
    assert.equal(lanes[1]?.items.length, 1);
  });

  it("builds release lanes with 'No release' last", () => {
    const lanes = buildBacklogLanes(ITEMS, "release", {
      releases: [
        { id: "rel_1", name: "v1.0", releaseDate: "2026-01-10", status: "PLANNED" },
      ],
    });
    assert.deepEqual(lanes.map((l) => l.key), ["rel_1", "none"]);
    assert.equal(lanes[0]?.pointsSum, 8);
    assert.equal(lanes[1]?.items.length, 1);
  });
});
