export type TicketIntakeMetrics = {
  total: number;
  open: number;
  needsInfo: number;
  acknowledging: number;
  acknowledged: number;
  sentToBacklog: number;
  cancelled: number;
  over3Days: number;
  over7Days: number;
  over14Days: number;
  avgOpenAgeDays: number;
  avgTimeToAckHours: number | null;
  avgAckEffortHours: number | null;
};

export type TicketIntakeMetricRow = {
  status: string;
  createdAt: Date;
  acknowledgedAt: Date | null;
  acknowledgementEffort: number | null;
};

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeTicketIntakeMetrics(
  tickets: readonly TicketIntakeMetricRow[],
  now: Date = new Date(),
): TicketIntakeMetrics {
  const nowMs = now.getTime();
  const d3 = nowMs - 3 * MS_PER_DAY;
  const d7 = nowMs - 7 * MS_PER_DAY;
  const d14 = nowMs - 14 * MS_PER_DAY;

  let open = 0;
  let needsInfo = 0;
  let acknowledging = 0;
  let acknowledged = 0;
  let sentToBacklog = 0;
  let cancelled = 0;

  let over3Days = 0;
  let over7Days = 0;
  let over14Days = 0;
  let openAgeSumDays = 0;
  let openCount = 0;

  let ackLeadSumHours = 0;
  let ackLeadCount = 0;
  let ackEffortSumHours = 0;
  let ackEffortCount = 0;

  for (const ticket of tickets) {
    switch (ticket.status) {
      case "OPEN":
        open += 1;
        break;
      case "NEEDS_INFO":
        needsInfo += 1;
        break;
      case "ACKNOWLEDGING":
        acknowledging += 1;
        break;
      case "ACKNOWLEDGED":
        acknowledged += 1;
        break;
      case "TRIAGED":
      case "SENT_TO_BACKLOG":
        sentToBacklog += 1;
        break;
      case "CANCELLED":
        cancelled += 1;
        break;
    }

    if (ticket.status !== "SENT_TO_BACKLOG" && ticket.status !== "CANCELLED") {
      const createdMs = ticket.createdAt.getTime();
      openCount += 1;
      openAgeSumDays += Math.max(0, (nowMs - createdMs) / MS_PER_DAY);
      if (createdMs <= d3) over3Days += 1;
      if (createdMs <= d7) over7Days += 1;
      if (createdMs <= d14) over14Days += 1;
    }

    if (ticket.acknowledgedAt) {
      const diffMs = ticket.acknowledgedAt.getTime() - ticket.createdAt.getTime();
      if (Number.isFinite(diffMs) && diffMs >= 0) {
        ackLeadSumHours += diffMs / MS_PER_HOUR;
        ackLeadCount += 1;
      }
    }

    if (
      ticket.acknowledgementEffort != null &&
      Number.isFinite(ticket.acknowledgementEffort) &&
      ticket.acknowledgementEffort > 0
    ) {
      ackEffortSumHours += ticket.acknowledgementEffort / 60;
      ackEffortCount += 1;
    }
  }

  return {
    total: tickets.length,
    open,
    needsInfo,
    acknowledging,
    acknowledged,
    sentToBacklog,
    cancelled,
    over3Days,
    over7Days,
    over14Days,
    avgOpenAgeDays: openCount > 0 ? roundOneDecimal(openAgeSumDays / openCount) : 0,
    avgTimeToAckHours:
      ackLeadCount > 0 ? roundOneDecimal(ackLeadSumHours / ackLeadCount) : null,
    avgAckEffortHours:
      ackEffortCount > 0
        ? roundOneDecimal(ackEffortSumHours / ackEffortCount)
        : null,
  };
}
