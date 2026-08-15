import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { AppToaster } from "@/components/app-toaster";
import {
  THEME_BOOTSTRAP_SCRIPT,
  ThemeBootstrap,
} from "@/components/theme-sync";
import {
  LOCALE_BOOTSTRAP_SCRIPT,
  LocaleBootstrap,
} from "@/i18n/locale-sync";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/i18n/locales";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QA Issue Opener",
  description:
    "Production issue tracking for QA testers and developers with in-app notifications and chat.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const cookieStore = await cookies();
  const initialLocale = normalizeLocale(
    cookieStore.get(LOCALE_COOKIE_NAME)?.value,
  );

  return (
    <html
      lang={initialLocale}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `${THEME_BOOTSTRAP_SCRIPT}${LOCALE_BOOTSTRAP_SCRIPT}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Providers initialLocale={initialLocale}>
          <ThemeBootstrap />
          <LocaleBootstrap />
          {children}
          <AppToaster />
        </Providers>
      {/* impeccable-live-start */}
<script src="http://localhost:8400/live.js?token=eae0b956-a35a-46a8-871f-bdc0f64d5231"></script>
{/* impeccable-live-end */}
</body>
    </html>
  );
}
