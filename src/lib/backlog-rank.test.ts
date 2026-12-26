import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BacklogRankError,
  idsInRankOrder,
  isOnMasterBacklog,
  isStoryPointValue,
  moveIdRelative,
  moveIdToIndex,
  moveIdToRank,
  nextAppendRank,
  rankPatches,
  ranksFromOrder,
  sortByRank,
  STORY_POINT_VALUES,
} from "./backlog-rank";
import {
  canCreateBacklogItem,
  canEditBugFields,
  canEditPbiRequirements,
  canManageEpics,
  canReorderBacklog,
  canViewBacklog,
} from "./permissions";
import type { AppRole } from "./types";

const ALL_ROLES: AppRole[] = [
  "MANAGEMENT",
  "QA",
  "DEVELOPER",
  "PM",
  "ADMIN",
];

describe("story points (PMS-BL-004)", () => {
  it("keeps Fibonacci presets 1..55 and accepts any integer 1..55", () => {
    assert.deepEqual(
      [...STORY_POINT_VALUES],
      [1, 2, 3, 5, 8, 13, 21, 34, 55],
    );
    for (const value of [1, 2, 3, 4, 5, 8, 10, 13, 21, 34, 55]) {
      assert.equal(isStoryPointValue(value), true);
    }
  });

  it("rejects empty, zero, decimals, and out-of-range numbers", () => {
    assert.equal(isStoryPointValue(null), false);
    assert.equal(isStoryPointValue(undefined), false);
    assert.equal(isStoryPointValue(0), false);
    assert.equal(isStoryPointValue(-3), false);
    assert.equal(isStoryPointValue(2.5), false);
    assert.equal(isStoryPointValue(56), false);
  });
});

describe("master backlog membership (PMS-BL-003)", () => {
  it("includes items with null sprintId", () => {
    assert.equal(isOnMasterBacklog({ sprintId: null }), true);
  });

  it("excludes items assigned to a sprint", () => {
    assert.equal(isOnMasterBacklog({ sprintId: "spr_1" }), false);
  });
});

describe("rank order helpers (PMS-BL-009)", () => {
  const items = [
    { id: "c", rank: 30 },
    { id: "a", rank: 10 },
    { id: "b", rank: 20 },
  ];

  it("sorts by rank then id", () => {
    assert.deepEqual(
      sortByRank(items).map((item) => item.id),
      ["a", "b", "c"],
    );
    assert.deepEqual(idsInRankOrder(items), ["a", "b", "c"]);
  });

  it("breaks rank ties by id for a stable order", () => {
    assert.deepEqual(
      sortByRank([
        { id: "b", rank: 1 },
        { id: "a", rank: 1 },
      ]).map((item) => item.id),
      ["a", "b"],
    );
  });

  it("assigns dense ranks 1..n from a desired order", () => {
    const ranks = ranksFromOrder(["c", "a", "b"]);
    assert.equal(ranks.get("c"), 1);
    assert.equal(ranks.get("a"), 2);
    assert.equal(ranks.get("b"), 3);
  });

  it("rejects duplicate ids when building ranks", () => {
    assert.throws(() => ranksFromOrder(["a", "a"]), BacklogRankError);
  });

  it("appends after the current max rank", () => {
    assert.equal(nextAppendRank(null), 1);
    assert.equal(nextAppendRank(undefined), 1);
    assert.equal(nextAppendRank(0), 1);
    assert.equal(nextAppendRank(7), 8);
  });
});

describe("reorder moves (PMS-BL-009)", () => {
  const order = ["a", "b", "c", "d"];

  it("moves an item to the front", () => {
    assert.deepEqual(moveIdToIndex(order, "c", 0), ["c", "a", "b", "d"]);
    assert.deepEqual(moveIdToRank(order, "d", 1), ["d", "a", "b", "c"]);
  });

  it("moves an item between two items", () => {
    assert.deepEqual(moveIdToIndex(order, "a", 2), ["b", "c", "a", "d"]);
    assert.deepEqual(moveIdRelative(order, "d", "before", "b"), [
      "a",
      "d",
      "b",
      "c",
    ]);
    assert.deepEqual(moveIdRelative(order, "a", "after", "c"), [
      "b",
      "c",
      "a",
      "d",
    ]);
  });

  it("moves an item to the end", () => {
    assert.deepEqual(moveIdToIndex(order, "a", 3), ["b", "c", "d", "a"]);
    assert.deepEqual(moveIdToRank(order, "b", 99), ["a", "c", "d", "b"]);
  });

  it("is a no-op when the item is already in position", () => {
    assert.deepEqual(moveIdToIndex(order, "b", 1), ["a", "b", "c", "d"]);
    assert.deepEqual(moveIdRelative(order, "b", "after", "a"), [
      "a",
      "b",
      "c",
      "d",
    ]);
    assert.deepEqual(moveIdRelative(order, "b", "before", "b"), [
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("clamps out-of-range indexes", () => {
    assert.deepEqual(moveIdToIndex(order, "b", -2), ["b", "a", "c", "d"]);
    assert.deepEqual(moveIdToIndex(order, "b", 50), ["a", "c", "d", "b"]);
  });

  it("throws when the moved or anchor id is unknown", () => {
    assert.throws(() => moveIdToIndex(order, "z", 0), BacklogRankError);
    assert.throws(
      () => moveIdRelative(order, "a", "before", "z"),
      BacklogRankError,
    );
  });

  it("emits patches only for ranks that changed", () => {
    const current = [
      { id: "a", rank: 1 },
      { id: "b", rank: 2 },
      { id: "c", rank: 3 },
    ];
    const patches = rankPatches(current, ["c", "a", "b"]);
    assert.deepEqual(patches, [
      { id: "c", rank: 1 },
      { id: "a", rank: 2 },
      { id: "b", rank: 3 },
    ]);

    const unchanged = rankPatches(current, ["a", "b", "c"]);
    assert.deepEqual(unchanged, []);
  });
});

describe("backlog permissions (PMS-BL-005, PMS-BL-009, PMS-EPC-002)", () => {
  it("lets every authenticated role view the backlog", () => {
    for (const role of ALL_ROLES) {
      assert.equal(canViewBacklog(role), true, role);
    }
  });

  it("lets only PM and ADMIN enrich PBI fields", () => {
    assert.equal(canEditPbiRequirements("PM"), true);
    assert.equal(canEditPbiRequirements("ADMIN"), true);
    for (const role of ALL_ROLES.filter((r) => r !== "PM" && r !== "ADMIN")) {
      assert.equal(canEditPbiRequirements(role), false, role);
    }
  });

  it("lets only PM and ADMIN reorder and manage epics", () => {
    for (const role of ALL_ROLES) {
      const allowed = role === "PM" || role === "ADMIN";
      assert.equal(canReorderBacklog(role), allowed, `reorder ${role}`);
      assert.equal(canManageEpics(role), allowed, `epics ${role}`);
    }
  });

  it("lets PM/ADMIN create any kind; QA only BUG", () => {
    assert.equal(canCreateBacklogItem("PM", "PBI"), true);
    assert.equal(canCreateBacklogItem("QA", "BUG"), true);
    assert.equal(canCreateBacklogItem("QA", "PBI"), false);
    assert.equal(canCreateBacklogItem("DEVELOPER", "BUG"), false);
  });

  it("lets delivery roles edit BUG fields but not MANAGEMENT", () => {
    assert.equal(canEditBugFields("MANAGEMENT"), false);
    assert.equal(canEditBugFields("QA"), true);
    assert.equal(canEditBugFields("DEVELOPER"), true);
    assert.equal(canEditBugFields("PM"), true);
    assert.equal(canEditBugFields("ADMIN"), true);
  });
});
