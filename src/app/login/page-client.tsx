"use client";

import { FormEvent, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bug, ClipboardList, GitBranch, ListChecks } from "lucide-react";
import { AppearanceToggles } from "@/components/appearance-toggles";
import {
  DENSITY_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from "@/components/theme-sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOCALE_STORAGE_KEY } from "@/i18n/locales";
import { useT } from "@/i18n/locale-provider";

async function persistGuestAppearance() {
  try {
    const preferences: Record<string, string> = {};
    const locale = localStorage.getItem(LOCALE_STORAGE_KEY);
    const theme = localStorage.getItem(THEME_STORAGE_KEY);
    const density = localStorage.getItem(DENSITY_STORAGE_KEY);
    if (locale === "en" || locale === "th") preferences.locale = locale;
    if (theme === "light" || theme === "dark" || theme === "system") {
      preferences.theme = theme;
    }
    if (density === "compact" || density === "comfortable") {
      preferences.density = density;
    }
    if (Object.keys(preferences).length === 0) return;
    await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences }),
    });
  } catch {
    /* best-effort; LocaleSync may still apply DB defaults */
  }
}

const LOGIN_FEATURES = [
  {
    icon: ListChecks,
    labelKey: "login.featureIssues",
    hintKey: "login.featureIssuesHint",
  },
  {
    icon: ClipboardList,
    labelKey: "login.featureTestCases",
    hintKey: "login.featureTestCasesHint",
  },
  {
    icon: GitBranch,
    labelKey: "login.featureHandoff",
    hintKey: "login.featureHandoffHint",
  },
] as const;

export default function LoginPage() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const destination = params.get("callbackUrl") || "/";

  useEffect(() => {
    router.prefetch(destination);
  }, [destination, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });
    if (res?.error) {
      setLoading(false);
      setError(t("login.invalidCredentials"));
      return;
    }
    await persistGuestAppearance();
    setLoading(false);
    router.replace(destination);
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg)] px-4 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-pink-500 via-[#7B68EE] to-sky-500 text-white">
            <Bug className="h-3.5 w-3.5" />
          </span>
          <span className="text-[13px]">QA Issue Opener</span>
        </div>
        <AppearanceToggles />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-6 shadow-[var(--nav-shadow)] sm:p-8">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)]">
              {t("login.title")}
            </h1>
            <p className="text-[13px] text-[var(--muted)]">
              {t("login.description")}
            </p>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">{t("login.username")}</Label>
              <Input
                id="username"
                type="text"
                autoComplete="username"
                placeholder={t("login.usernamePlaceholder")}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t("login.password")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder={t("login.passwordPlaceholder")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error ? (
              <p className="text-[13px] text-[var(--danger)]">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("login.signingIn") : t("login.submit")}
            </Button>
          </form>
        </div>

        <ul className="mt-8 space-y-4">
          {LOGIN_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.labelKey}
                className="flex gap-3 text-[var(--muted)]"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                <div>
                  <p className="text-[13px] font-medium text-[var(--ink)]">
                    {t(feature.labelKey)}
                  </p>
                  <p className="text-[12px]">{t(feature.hintKey)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}