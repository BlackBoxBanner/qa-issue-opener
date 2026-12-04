import { parseCalendarDateString } from "@/lib/bangkok-calendar";

export function parseOptionalCalendarDate(
  value: string | null | undefined,
): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const parsed = parseCalendarDateString(value);
  if (!parsed) {
    throw new Error("Invalid calendar date");
  }
  return parsed;
}