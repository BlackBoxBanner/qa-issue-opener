/** Pure helpers for append-only task work log history (rounds & cumulative effort). */

export type TaskWorkLogEntry = {
  action: string;
  role: string;
  effortMinutes: number;
  round: number;
};

export type TaskWorkLogSummary = {
  rounds: number;
  devMinutes: number;
  qaMinutes: number;
  pmMinutes: number;
  totalMinutes: number;
};

export function nextWorkLogRound(existingCount: number): number {
  return Math.max(0, existingCount) + 1;
}

export function summarizeWorkLogs(
  logs: ReadonlyArray<Pick<TaskWorkLogEntry, "role" | "action" | "effortMinutes">>,
): TaskWorkLogSummary {
  let devMinutes = 0;
  let qaMinutes = 0;
  let pmMinutes = 0;
  for (const log of logs) {
    const mins = Math.max(0, log.effortMinutes);
    if (log.action.startsWith("QA_") || log.role === "QA") {
      qaMinutes += mins;
    } else if (log.role === "PM") {
      pmMinutes += mins;
    } else {
      devMinutes += mins;
    }
  }
  return {
    rounds: logs.length,
    devMinutes,
    qaMinutes,
    pmMinutes,
    totalMinutes: devMinutes + qaMinutes + pmMinutes,
  };
}
