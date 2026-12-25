import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeTicketIntakeMetrics } from "./ticket-intake-metrics";

describe("computeTicketIntakeMetrics", () => {
  const now = new Date("2026-12-24T12:00:00.000Z");

  it("returns zeroes and null averages when empty", () => {
    assert.deepEqual(computeTicketIntakeMetrics([], now), {
      total: 0,
      open: 0,
      needsInfo: 0,
      acknowledging: 0,
      acknowledged: 0,
      sentToBacklog: 0,
      cancelled: 0,
      over3Days: 0,
      over7Days: 0,
      over14Days: 0,
      avgOpenAgeDays: 0,
      avgTimeToAckHours: null,
      avgAckEffortHours: null,
    });
  });

  it("aggregates counts, ageing buckets, lead time, and acknowledgement effort", () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const hourMs = 60 * 60 * 1000;
    const rows = [
      // Open 2 days ago
      {
        status: "OPEN",
        createdAt: new Date(now.getTime() - 2 * dayMs),
        acknowledgedAt: null,
        acknowledgementEffort: null,
      },
      // Needs info 5 days ago (>3d)
      {
        status: "NEEDS_INFO",
        createdAt: new Date(now.getTime() - 5 * dayMs),
        acknowledgedAt: null,
        acknowledgementEffort: null,
      },
      // Acknowledging 8 days ago (>3d, >7d)
      {
        status: "ACKNOWLEDGING",
        createdAt: new Date(now.getTime() - 8 * dayMs),
        acknowledgedAt: null,
        acknowledgementEffort: null,
      },
      // Acknowledged 15 days ago (>3d, >7d, >14d), acked 3h after open, 30 min effort
      {
        status: "ACKNOWLEDGED",
        createdAt: new Date(now.getTime() - 15 * dayMs),
        acknowledgedAt: new Date(now.getTime() - 15 * dayMs + 3 * hourMs),
        acknowledgementEffort: 30,
      },
      // Sent to backlog 20 days ago (does NOT count toward open ageing), acked 1h after open, 90 min effort
      {
        status: "SENT_TO_BACKLOG",
        createdAt: new Date(now.getTime() - 20 * dayMs),
        acknowledgedAt: new Date(now.getTime() - 20 * dayMs + 1 * hourMs),
        acknowledgementEffort: 90,
      },
      // Cancelled 30 days ago (does NOT count toward open ageing)
      {
        status: "CANCELLED",
        createdAt: new Date(now.getTime() - 30 * dayMs),
        acknowledgedAt: null,
        acknowledgementEffort: null,
      },
    ];

    const metrics = computeTicketIntakeMetrics(rows, now);
    assert.deepEqual(metrics, {
      total: 6,
      open: 1,
      needsInfo: 1,
      acknowledging: 1,
      acknowledged: 1,
      sentToBacklog: 1,
      cancelled: 1,
      over3Days: 3,
      over7Days: 2,
      over14Days: 1,
      // open ages: 2, 5, 8, 15 -> sum 30 / 4 = 7.5
      avgOpenAgeDays: 7.5,
      // ack lead: (3 + 1) / 2 = 2.0
      avgTimeToAckHours: 2,
      // ack effort: (0.5 + 1.5) / 2 = 1.0
      avgAckEffortHours: 1,
    });
  });
});
