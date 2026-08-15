"use client";

import { useEffect, useRef } from "react";
import { applyLocale, useLocale } from "@/i18n/locale-provider";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  type AppLocale,
} from "@/i18n/locales";

/** Inline bootstrap for root layout — sets html lang before paint. */
export const LOCALE_BOOTSTRAP_SCRIPT = `(function(){try{var l=localStorage.getItem("${LOCALE_STORAGE_KEY}");if(l==="th"||l==="en"){document.documentElement.lang=l;document.cookie="${LOCALE_COOKIE_NAME}="+l+";path=/;max-age=31536000;SameSite=Lax";}}catch(e){}})();`;

export function LocaleSync({
  locale,
  persisted = true,
}: {
  locale: AppLocale;
  /** False when the user has no UserPreference row yet — keep guest localStorage. */
  persisted?: boolean;
}) {
  const { setLocale } = useLocale();
  const adoptedGuest = useRef(false);

  useEffect(() => {
    if (!persisted && !adoptedGuest.current) {
      adoptedGuest.current = true;
      try {
        const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
        const guest = normalizeLocale(stored ?? DEFAULT_LOCALE);
        applyLocale(guest);
        setLocale(guest);
        if (guest !== locale) {
          void fetch("/api/me", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ preferences: { locale: guest } }),
          });
        }
        return;
      } catch {
        /* fall through to DB/default */
      }
    }

    const next = normalizeLocale(locale);
    applyLocale(next);
    setLocale(next);
  }, [locale, persisted, setLocale]);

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
