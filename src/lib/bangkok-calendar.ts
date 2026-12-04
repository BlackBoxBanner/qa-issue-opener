/** Asia/Bangkok is UTC+7 year-round (no DST). */
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type BangkokParts = {
  year: number;
  month: number;
  day: number;
  weekday: number;
};

export function bangkokParts(date: Date): BangkokParts {
  const shifted = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

/** Midnight Asia/Bangkok for a calendar Y-M-D, as a UTC Date (for @db.Date storage). */
export function calendarDateUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day));
}

export function bangkokTodayDate(now: Date = new Date()): Date {
  const { year, month, day } = bangkokParts(now);
  return calendarDateUtc(year, month, day);
}

export function mondayWeekStart(now: Date): Date {
  const { year, month, day, weekday } = bangkokParts(now);
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1;
  const monday = new Date(Date.UTC(year, month, day));
  monday.setUTCDate(monday.getUTCDate() - daysFromMonday);
  return calendarDateUtc(
    monday.getUTCFullYear(),
    monday.getUTCMonth(),
    monday.getUTCDate(),
  );
}

/** Sunday (end of week) for the Mon–Sun week containing `now`, as a calendar date. */
export function sundayWeekEnd(now: Date): Date {
  const monday = mondayWeekStart(now);
  return new Date(monday.getTime() + 6 * MS_PER_DAY);
}

/** Monday after the current Bangkok week. */
export function nextWeekMonday(now: Date): Date {
  const sunday = sundayWeekEnd(now);
  return new Date(sunday.getTime() + MS_PER_DAY);
}

/**
 * Local Date with the same Y-M-D as a UTC calendar date.
 * date-fns `format` reads local fields; formatting the UTC instant shifts the day west of UTC.
 */
export function localDateFromUtcCalendar(date: Date): Date {
  return new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
}

export function calendarDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseCalendarDateString(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = calendarDateUtc(y, m - 1, d);
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

export function formatCalendarDateString(
  value: Date | null | undefined,
): string | null {
  if (value == null) return null;
  return calendarDateKey(value);
}