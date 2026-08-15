"use client";

import { SessionProvider } from "next-auth/react";
import { LocaleProvider } from "@/i18n/locale-provider";
import type { AppLocale } from "@/i18n/locales";

export function Providers({
  children,
  initialLocale,
}: {
  children: React.ReactNode;
  initialLocale?: AppLocale;
}) {
  return (
    <SessionProvider>
      <LocaleProvider initialLocale={initialLocale}>{children}</LocaleProvider>
    </SessionProvider>
  );
}
