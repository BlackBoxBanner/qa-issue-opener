/** Pure helpers for aggregating TaskWorkLog entries across people, roles, and dates. */

import { calendarDateUtc } from "@/lib/bangkok-calendar";

export type WorkLogAggRow = {
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  effortMinutes: number;
};

export type WorkLogPersonTotal = {
  actorId: string;
  actorName: string;
  actorRole: string;
  rounds: number;
  devMinutes: number;
  qaMinutes: number;
  pmMinutes: number;
  totalMinutes: number;
};

export type WorkLogReportTotals = {
  rounds: number;
  devMinutes: number;
  qaMinutes: number;
  pmMinutes: number;
  totalMinutes: number;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Bangkok (UTC+7) inclusive day range converted to UTC Date bounds. */
export function parseWorkLogDateRange(input: {
  from?: string | null;
  to?: string | null;
}): { gte?: Date; lte?: Date } {
  const BANGKOK_MS = 7 * 60 * 60 * 1000;
  const result: { gte?: Date; lte?: Date } = {};
  if (input.from && DATE_RE.test(input.from)) {
    const [y, m, d] = input.from.split("-").map(Number);
    result.gte = new Date(
      calendarDateUtc(y!, m! - 1, d!).getTime() - BANGKOK_MS,
    );
  }
  if (input.to && DATE_RE.test(input.to)) {
    const [y, m, d] = input.to.split("-").map(Number);
    // End of day Bangkok: next day 00:00 BKK minus 1ms
    result.lte = new Date(
      calendarDateUtc(y!, m! - 1, d! + 1).getTime() - BANGKOK_MS - 1,
    );
  }
  return result;
}

export function formatMinutesAsHours(minutes: number): string {
  const hours = minutes / 60;
  return `${Math.round(hours * 10) / 10}h`;
}

export function aggregateWorkLogsByPerson(
  rows: ReadonlyArray<WorkLogAggRow>,
): { totals: WorkLogReportTotals; byPerson: WorkLogPersonTotal[] } {
  const totals: WorkLogReportTotals = {
    rounds: 0,
    devMinutes: 0,
    qaMinutes: 0,
    pmMinutes: 0,
    totalMinutes: 0,
  };
  const map = new Map<string, WorkLogPersonTotal>();

  for (const row of rows) {
    const mins = Math.max(0, row.effortMinutes);
    const bucket = map.get(row.actorId) ?? {
      actorId: row.actorId,
      actorName: row.actorName,
      actorRole: row.actorRole,
      rounds: 0,
      devMinutes: 0,
      qaMinutes: 0,
      pmMinutes: 0,
      totalMinutes: 0,
    };

    bucket.rounds += 1;
    bucket.totalMinutes += mins;
    totals.rounds += 1;
    totals.totalMinutes += mins;

    if (row.action.startsWith("QA_") || row.actorRole === "QA") {
      bucket.qaMinutes += mins;
      totals.qaMinutes += mins;
    } else if (row.actorRole === "PM") {
      bucket.pmMinutes += mins;
      totals.pmMinutes += mins;
    } else {
      bucket.devMinutes += mins;
      totals.devMinutes += mins;
    }

    map.set(row.actorId, bucket);
  }

  const byPerson = [...map.values()].sort(
    (a, b) =>
      b.totalMinutes - a.totalMinutes ||
      a.actorName.localeCompare(b.actorName),
  );

  return { totals, byPerson };
}
