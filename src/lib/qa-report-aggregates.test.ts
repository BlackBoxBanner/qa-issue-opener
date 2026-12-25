import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  backlogReportMineWhere,
  backlogReportWorkspaceWhere,
  buildQaReportFromItems,
  emptyScopeCounts,
  emptyStatusCounts,
  fillReportStatusCounts,
  fillScopeCounts,
  OPEN_PIPELINE_STATUSES,
  resolvedBacklogWhere,
  type QaReportItemRow,
} from "./qa-report-aggregates";

describe("QA / progress report backlog aggregation", () => {
  it("scopes workspace totals through BacklogItem.project, not Issue", () => {
    assert.deepEqual(backlogReportWorkspaceWhere("ws_a"), {
      project: { workspaceId: "ws_a" },
    });
  });

  it("counts QA-owned work via createdBy or the ticket opener", () => {
    assert.deepEqual(backlogReportMineWhere("ws_a", "user_qa"), {
      AND: [
        { project: { workspaceId: "ws_a" } },
        {
          OR: [
            { createdById: "user_qa" },
            { ticket: { is: { openedById: "user_qa" } } },
          ],
        },
      ],
    });
  });

  it("treats RESOLVED + updatedAt as the resolved window (no IssueStatusHistory)", () => {
    const gte = new Date("2026-12-16T00:00:00.000Z");
    const lt = new Date("2026-12-23T00:00:00.000Z");
    assert.deepEqual(resolvedBacklogWhere({ gte, lt }), {
      status: "RESOLVED",
      updatedAt: { gte, lt },
    });
  });

  it("builds pipeline totals from backlog rows only", () => {
    const now = new Date("2026-12-23T00:00:00.000Z");
    const items: QaReportItemRow[] = [
      {
        id: "bli_open",
        code: "PBI-1",
        title: "New work",
        status: "OPEN",
        scope: "BACKEND",
        mediaUrls: [],
        reproductionSteps: "",
        createdAt: new Date("2026-12-20T00:00:00.000Z"),
        updatedAt: now,
        assignee: null,
      },
      {
        id: "bli_ready",
        code: "BUG-2",
        title: "Verify me",
        status: "READY_TO_SHIP",
        scope: null,
        mediaUrls: ["https://example.com/a.png"],
        reproductionSteps: "Click then observe",
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
        updatedAt: now,
        assignee: { name: "Dev" },
      },
    ];
    const statusCounts = fillReportStatusCounts([
      { status: "OPEN", _count: { _all: 1 } },
      { status: "READY_TO_SHIP", _count: { _all: 1 } },
    ]);
    const report = buildQaReportFromItems({
      items,
      statusCounts,
      scopeCounts: fillScopeCounts([
        { scope: "BACKEND", _count: { _all: 1 } },
        { scope: null, _count: { _all: 1 } },
      ]),
      createdLast7Days: 1,
      createdLast30Days: 2,
      resolvedLast7Days: 0,
      resolvedLast30Days: 0,
      recentResolved: [],
      now,
    });

    assert.equal(report.totals.reported, 2);
    assert.equal(report.totals.inPipeline, 2);
    assert.equal(report.totals.waitingVerification, 1);
    assert.equal(report.totals.withMedia, 1);
    assert.equal(report.totals.withReproductionSteps, 1);
    assert.equal(report.scopeCounts.BACKEND, 1);
    assert.equal(report.scopeCounts.OTHER, 0);
    assert.equal(
      report.attention.find((row) => row.reason === "waiting_verification")?.id,
      "bli_ready",
    );
    assert.equal(
      report.attention.find((row) => row.reason === "unassigned")?.id,
      "bli_open",
    );
    assert.equal(report.oldestOpen[0]?.id, "bli_ready");
    assert.ok(OPEN_PIPELINE_STATUSES.includes("READY_TO_SHIP"));
    assert.equal(emptyStatusCounts().RESOLVED, 0);
    assert.equal(emptyScopeCounts().BACKEND, 0);
  });
});
