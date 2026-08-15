export const LOCALE_VALUES = ["en", "th"] as const;
export type AppLocale = (typeof LOCALE_VALUES)[number];

export const DEFAULT_LOCALE: AppLocale = "en";

export const LOCALE_STORAGE_KEY = "qa-locale";
export const LOCALE_COOKIE_NAME = "qa-locale";

export function isAppLocale(value: string): value is AppLocale {
  return (LOCALE_VALUES as readonly string[]).includes(value);
}

export function normalizeLocale(value: string | null | undefined): AppLocale {
  if (value && isAppLocale(value)) return value;
  return DEFAULT_LOCALE;
}
