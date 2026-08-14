import type { Metadata, Viewport } from "next";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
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
        <Providers>
          <ThemeBootstrap />
          <LocaleBootstrap />
          {children}
          <AppToaster />
        </Providers>
      </body>
    </html>
  );
}
