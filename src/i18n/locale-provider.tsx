"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  type AppLocale,
} from "@/i18n/locales";
import en from "@/i18n/messages/en";
import th from "@/i18n/messages/th";
import { translate, type MessageParams, type TranslateFn } from "@/i18n/t";

const catalogs = { en, th } as const;

type LocaleContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  t: TranslateFn;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function applyLocale(locale: AppLocale) {
  const next = normalizeLocale(locale);
  if (typeof document !== "undefined") {
    document.documentElement.lang = next;
    document.cookie = `${LOCALE_COOKIE_NAME}=${next};path=/;max-age=31536000;SameSite=Lax`;
  }
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    /* private mode / blocked storage */
  }
  try {
    window.dispatchEvent(
      new CustomEvent("qa-locale", { detail: { locale: next } }),
    );
  } catch {
    /* ignore */
  }
  return next;
}

export function LocaleProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: AppLocale;
}) {
  const [locale, setLocaleState] = useState<AppLocale>(() =>
    normalizeLocale(initialLocale ?? DEFAULT_LOCALE),
  );

  const setLocale = useCallback((next: AppLocale) => {
    const applied = applyLocale(next);
    setLocaleState(applied);
  }, []);

  const t = useCallback<TranslateFn>(
    (key, params) => translate(catalogs[locale], key, params),
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return ctx;
}

export function useT() {
  return useLocale().t;
}

export function tStatic(locale: AppLocale, key: string, params?: MessageParams) {
  return translate(catalogs[normalizeLocale(locale)], key, params);
}
