import {
  bangkokParts,
  calendarDateKey,
  calendarDateUtc,
  parseCalendarDateString,
} from "@/lib/bangkok-calendar";

/** Default sprint length in calendar days (PMS-SPR-002). */
export const SPRINT_LENGTH_DAYS = 14;

/** JS weekday for Tuesday (0 = Sunday). */
export const SPRINT_START_WEEKDAY = 2;

/** How many future sprints to keep after the current window. */
export const SPRINT_CADENCE_LOOKAHEAD = 2;

/** Safety cap when materializing repeating sprints. */
export const SPRINT_CADENCE_MAX_WINDOWS = 260;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type SprintCadence = {
  startNumber: number;
  startDate: Date;
  endDate: Date;
  repeatEveryDays: number;
  horizonEndDate?: Date | null;
};

export type SprintCadenceWindow = {
  number: number;
  startDate: Date;
  endDate: Date;
};

export class SprintCadenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SprintCadenceError";
  }
}

function addUtcCalendarDays(date: Date, days: number): Date {
  const next = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + days,
    ),
  );
  return calendarDateUtc(
    next.getUTCFullYear(),
    next.getUTCMonth(),
    next.getUTCDate(),
  );
}

export function inclusiveCalendarDays(startDate: Date, endDate: Date): number {
  return Math.round((endDate.getTime() - startDate.getTime()) / MS_PER_DAY) + 1;
}

/**
 * Next Tuesday in Asia/Bangkok, inclusive of today when today is Tuesday.
 * Stored as a UTC calendar date for `@db.Date`.
 */
export function nextTuesdayStart(now: Date = new Date()): Date {
  const { year, month, day, weekday } = bangkokParts(now);
  const daysUntilTuesday = (SPRINT_START_WEEKDAY - weekday + 7) % 7;
  return addUtcCalendarDays(
    calendarDateUtc(year, month, day),
    daysUntilTuesday,
  );
}

/** Inclusive end date: a 14-day Tuesday sprint ends on Monday. */
export function sprintEndFromStart(startDate: Date): Date {
  return addUtcCalendarDays(startDate, SPRINT_LENGTH_DAYS - 1);
}

export function defaultSprintWindow(now: Date = new Date()): {
  startDate: Date;
  endDate: Date;
} {
  const startDate = nextTuesdayStart(now);
  return { startDate, endDate: sprintEndFromStart(startDate) };
}

export function defaultSprintName(startDate: Date): string {
  return `Sprint ${calendarDateKey(startDate)}`;
}

export function numberedSprintName(number: number): string {
  return `Sprint ${number}`;
}

export function defaultSprintCadence(now: Date = new Date()): SprintCadence {
  const window = defaultSprintWindow(now);
  return {
    startNumber: 1,
    startDate: window.startDate,
    endDate: window.endDate,
    repeatEveryDays: SPRINT_LENGTH_DAYS,
  };
}

/** Inclusive sprint window from a YYYY-MM-DD start and length in days. */
export function sprintRangeFromStartDate(
  startIso: string,
  lengthDays: number,
): { start: string; end: string } | null {
  if (!Number.isInteger(lengthDays) || lengthDays < 1 || lengthDays > 366) {
    return null;
  }
  const startDate = parseCalendarDateString(startIso);
  if (!startDate) return null;
  return {
    start: startIso,
    end: calendarDateKey(addUtcCalendarDays(startDate, lengthDays - 1)),
  };
}

/**
 * Snap a planning range to whole sprints of `repeatEveryDays`.
 * The end date moves forward so every selected day belongs to a sprint.
 */
export function snapSprintHorizon(
  startIso: string,
  endIso: string,
  repeatEveryDays: number,
): {
  start: string;
  end: string;
  firstSprintEnd: string;
  sprintCount: number;
} | null {
  if (
    !Number.isInteger(repeatEveryDays) ||
    repeatEveryDays < 1 ||
    repeatEveryDays > 366
  ) {
    return null;
  }
  const startDate = parseCalendarDateString(startIso);
  if (!startDate) return null;
  const parsedEnd = parseCalendarDateString(endIso);
  const endDate =
    parsedEnd && parsedEnd.getTime() >= startDate.getTime()
      ? parsedEnd
      : startDate;
  const offsetDays = inclusiveCalendarDays(startDate, endDate) - 1;
  const sprintCount = Math.floor(offsetDays / repeatEveryDays) + 1;
  return {
    start: startIso,
    end: calendarDateKey(
      addUtcCalendarDays(startDate, sprintCount * repeatEveryDays - 1),
    ),
    firstSprintEnd: calendarDateKey(
      addUtcCalendarDays(startDate, repeatEveryDays - 1),
    ),
    sprintCount,
  };
}

export function assertSprintCadence(cadence: SprintCadence): void {
  if (!Number.isInteger(cadence.startNumber) || cadence.startNumber < 1) {
    throw new SprintCadenceError(
      "Start sprint number must be a positive integer",
    );
  }
  if (cadence.endDate.getTime() < cadence.startDate.getTime()) {
    throw new SprintCadenceError(
      "Sprint end date must be on or after the start date",
    );
  }
  if (
    !Number.isInteger(cadence.repeatEveryDays) ||
    cadence.repeatEveryDays < 1 ||
    cadence.repeatEveryDays > 366
  ) {
    throw new SprintCadenceError("Repeat every must be between 1 and 366 days");
  }
  const lengthDays = inclusiveCalendarDays(cadence.startDate, cadence.endDate);
  if (cadence.repeatEveryDays < lengthDays) {
    throw new SprintCadenceError(
      "Repeat interval must be at least as long as the sprint",
    );
  }
}

export function cadenceWindowAt(
  cadence: SprintCadence,
  index: number,
): SprintCadenceWindow {
  return {
    number: cadence.startNumber + index,
    startDate: addUtcCalendarDays(
      cadence.startDate,
      index * cadence.repeatEveryDays,
    ),
    endDate: addUtcCalendarDays(
      cadence.endDate,
      index * cadence.repeatEveryDays,
    ),
  };
}

/**
 * Windows from the cadence start through the sprint covering `today`
 * (or the first upcoming sprint) plus `lookahead` future sprints.
 */
export function cadenceWindowsToEnsure(
  cadence: SprintCadence,
  today: Date,
  lookahead: number = SPRINT_CADENCE_LOOKAHEAD,
): SprintCadenceWindow[] {
  assertSprintCadence(cadence);
  const windows: SprintCadenceWindow[] = [];
  let currentIndex = 0;
  let foundCurrent = false;
  const horizonEnd = cadence.horizonEndDate ?? null;
  for (let index = 0; index < SPRINT_CADENCE_MAX_WINDOWS; index += 1) {
    const window = cadenceWindowAt(cadence, index);
    windows.push(window);
    const coversToday = window.endDate.getTime() >= today.getTime();
    if (!foundCurrent && coversToday) {
      currentIndex = index;
      foundCurrent = true;
    }
    const coversHorizon =
      horizonEnd == null || window.endDate.getTime() >= horizonEnd.getTime();
    if (coversToday && coversHorizon) {
      break;
    }
  }
  if (!foundCurrent) {
    currentIndex = windows.length - 1;
  }
  const lastIndex = Math.min(
    Math.max(currentIndex + lookahead, windows.length - 1),
    SPRINT_CADENCE_MAX_WINDOWS - 1,
  );
  while (windows.length <= lastIndex) {
    windows.push(cadenceWindowAt(cadence, windows.length));
  }
  return windows;
}
