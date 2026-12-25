import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { IBM_Plex_Mono, Inter, Noto_Sans_Thai } from "next/font/google";
import { Providers } from "@/components/providers";
import { AppToaster } from "@/components/app-toaster";
import {
  THEME_BOOTSTRAP_SCRIPT,
  ThemeBootstrap,
} from "@/components/theme-sync";
import { LOCALE_BOOTSTRAP_SCRIPT, LocaleBootstrap } from "@/i18n/locale-sync";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/i18n/locales";
import type { MessageTree } from "@/i18n/t";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-sans-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Relay",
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
  const initialMessages = (
    initialLocale === "th"
      ? (await import("@/i18n/messages/th")).default
      : (await import("@/i18n/messages/en")).default
  ) as MessageTree;

  return (
    <html
      lang={initialLocale}
      suppressHydrationWarning
      className={`${inter.variable} ${notoSansThai.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `${THEME_BOOTSTRAP_SCRIPT}${LOCALE_BOOTSTRAP_SCRIPT}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Providers
          initialLocale={initialLocale}
          initialMessages={initialMessages}
        >
          <ThemeBootstrap />
          <LocaleBootstrap />
          {children}
          <AppToaster />
        </Providers>
      </body>
    </html>
  );
}
