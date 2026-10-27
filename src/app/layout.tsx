import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import { Providers } from "@/components/providers";
import { AppToaster } from "@/components/app-toaster";
import {
  THEME_BOOTSTRAP_SCRIPT,
  ThemeBootstrap,
} from "@/components/theme-sync";
import { LOCALE_BOOTSTRAP_SCRIPT, LocaleBootstrap } from "@/i18n/locale-sync";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/i18n/locales";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600"],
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
      className={`${spaceGrotesk.variable} ${ibmPlexMono.variable} h-full antialiased`}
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
        {process.env.NODE_ENV === "development" ? (
          <>{/* impeccable-live-slot */}</>
        ) : null}
      </body>
    </html>
  );
}
