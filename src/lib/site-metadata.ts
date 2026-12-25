export const SITE_NAME = "Relay";
export const SITE_SHORT_NAME = "Relay";
export const SITE_TITLE = "Relay — Issue Tracker & Project Workspace";
export const SITE_DESCRIPTION =
  "Internal issue tracking, sprint planning, backlog, and QA workflows for testers, developers, and PMs.";
export const SITE_LOGIN_DESCRIPTION =
  "Sign in to Relay to manage issues, sprints, backlog, test cases, and team intake.";
export const SITE_OG_ALT = "Relay — Internal issue tracker and project workspace";

export const BRAND_PRIMARY = "#1d4ed8";
export const THEME_COLOR_LIGHT = "#f4f5f7";
export const THEME_COLOR_DARK = "#14161b";

const DEFAULT_LOCAL_URL = "http://localhost:3000";

export type SiteUrlEnv = {
  AUTH_URL?: string;
  NEXT_PUBLIC_APP_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  VERCEL_URL?: string;
};

function parseValidUrl(raw: string | undefined): URL | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    return new URL(withProtocol);
  } catch {
    return null;
  }
}

export function resolveSiteUrl(
  env: SiteUrlEnv = {
    AUTH_URL: process.env.AUTH_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    VERCEL_URL: process.env.VERCEL_URL,
  },
): URL {
  const candidates = [
    env.AUTH_URL,
    env.NEXT_PUBLIC_APP_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_URL,
  ];

  for (const candidate of candidates) {
    const parsed = parseValidUrl(candidate);
    if (parsed) return parsed;
  }

  return new URL(DEFAULT_LOCAL_URL);
}

export function getMetadataBase(): URL {
  return resolveSiteUrl();
}
