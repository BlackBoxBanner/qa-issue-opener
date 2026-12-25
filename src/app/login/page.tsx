import type { Metadata } from "next";
import { Suspense } from "react";
import LoginPage from "@/features/settings/login-page-client";
import {
  SITE_LOGIN_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
} from "@/lib/site-metadata";

export const metadata: Metadata = {
  title: "Sign in",
  description: SITE_LOGIN_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_LOGIN_DESCRIPTION,
    url: "/login",
    locale: "en_US",
    alternateLocale: ["th_TH"],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_LOGIN_DESCRIPTION,
  },
};

function LoginFallback() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center bg-[var(--sidebar)] px-4"
      aria-busy="true"
      aria-label="Loading sign in"
    >
      <div className="w-full max-w-sm border border-[var(--border)] bg-[var(--panel)] p-6">
        <div className="h-5 w-40 animate-pulse rounded-[var(--radius-chip)] bg-[var(--surface)]" />
        <div className="mt-2 h-4 w-56 animate-pulse rounded-[var(--radius-chip)] bg-[var(--surface)]" />
        <div className="mt-6 space-y-2">
          <div className="h-3 w-20 animate-pulse rounded-[var(--radius-chip)] bg-[var(--surface)]" />
          <div className="h-8 w-full animate-pulse rounded-[var(--radius-control)] bg-[var(--surface)]" />
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-3 w-20 animate-pulse rounded-[var(--radius-chip)] bg-[var(--surface)]" />
          <div className="h-8 w-full animate-pulse rounded-[var(--radius-control)] bg-[var(--surface)]" />
        </div>
        <div className="mt-6 h-8 w-full animate-pulse rounded-[var(--radius-control)] bg-[var(--hover)]" />
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginPage />
    </Suspense>
  );
}
