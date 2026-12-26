"use client";

import { SessionProvider } from "next-auth/react";
import { LocaleProvider } from "@/i18n/locale-provider";
import type { AppLocale } from "@/i18n/locales";
import type { MessageTree } from "@/i18n/t";

export function Providers({
  children,
  initialLocale,
  initialMessages,
}: {
  children: React.ReactNode;
  initialLocale?: AppLocale;
  initialMessages: MessageTree;
}) {
  return (
    <SessionProvider refetchOnWindowFocus={false} refetchInterval={0}>
      <LocaleProvider
        initialLocale={initialLocale}
        initialMessages={initialMessages}
      >
        {children}
      </LocaleProvider>
    </SessionProvider>
  );
}
