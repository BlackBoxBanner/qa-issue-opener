"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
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
import { translate, type MessageTree, type TranslateFn } from "@/i18n/t";

type LocaleContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  t: TranslateFn;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

async function loadLocaleCatalog(locale: AppLocale): Promise<MessageTree> {
  if (locale === "th") {
    return (await import("@/i18n/messages/th")).default as MessageTree;
  }
  return (await import("@/i18n/messages/en")).default as MessageTree;
}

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
  initialMessages,
}: {
  children: ReactNode;
  initialLocale?: AppLocale;
  initialMessages: MessageTree;
}) {
  const normalizedInitial = normalizeLocale(initialLocale ?? DEFAULT_LOCALE);
  const [locale, setLocaleState] = useState<AppLocale>(normalizedInitial);
  const [messages, setMessages] = useState<MessageTree>(initialMessages);
  const catalogCacheRef = useRef<Partial<Record<AppLocale, MessageTree>>>({
    [normalizedInitial]: initialMessages,
  });
  const latestRequestedRef = useRef<AppLocale>(normalizedInitial);

  const setLocale = useCallback((next: AppLocale) => {
    const applied = applyLocale(next);
    latestRequestedRef.current = applied;
    const cached = catalogCacheRef.current[applied];
    if (cached) {
      setMessages(cached);
      setLocaleState(applied);
      return;
    }
    void loadLocaleCatalog(applied).then((loaded) => {
      catalogCacheRef.current[applied] = loaded;
      if (latestRequestedRef.current !== applied) return;
      setMessages(loaded);
      setLocaleState(applied);
    });
  }, []);

  const t = useCallback<TranslateFn>(
    (key, params) => translate(messages, key, params),
    [messages],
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
