"use client";

import { useEffect } from "react";
import { applyLocale, useLocale } from "@/i18n/locale-provider";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  type AppLocale,
} from "@/i18n/locales";

/** Inline bootstrap for root layout — sets html lang before paint. */
export const LOCALE_BOOTSTRAP_SCRIPT = `(function(){try{var l=localStorage.getItem("${LOCALE_STORAGE_KEY}");if(l==="th"||l==="en"){document.documentElement.lang=l;}}catch(e){}})();`;

export function LocaleSync({ locale }: { locale: AppLocale }) {
  const { setLocale } = useLocale();

  useEffect(() => {
    const next = normalizeLocale(locale);
    applyLocale(next);
    setLocale(next);
  }, [locale, setLocale]);

  return null;
}

/** Applies cached locale on public routes (e.g. login) without DB prefs. */
export function LocaleBootstrap() {
  const { setLocale } = useLocale();

  useEffect(() => {
    try {
      const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
      const next = normalizeLocale(stored ?? DEFAULT_LOCALE);
      applyLocale(next);
      setLocale(next);
    } catch {
      applyLocale(DEFAULT_LOCALE);
      setLocale(DEFAULT_LOCALE);
    }
  }, [setLocale]);

  return null;
}
