"use client";

import { FormEvent, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bug } from "lucide-react";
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
    <div className="grid min-h-dvh w-full lg:grid-cols-[minmax(0,1.1fr)_minmax(22rem,28rem)]">
      <section className="relative hidden overflow-hidden bg-[var(--chrome)] text-[var(--chrome-fg)] lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "linear-gradient(to right, color-mix(in oklch, var(--chrome-fg) 18%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklch, var(--chrome-fg) 18%, transparent) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--warning-soft)] text-[var(--warning-ink)]">
            <Bug className="h-5 w-5" />
          </span>
          <p className="font-mono text-sm tracking-[0.14em] uppercase">
            QA Issue Opener
          </p>
        </div>
        <div className="relative max-w-xl space-y-4">
          <p className="font-mono text-[11px] tracking-[0.18em] text-[var(--chrome-muted)] uppercase">
            Signal Desk
          </p>
          <h1 className="text-4xl font-semibold tracking-tight xl:text-5xl">
            {t("login.title")}
          </h1>
          <p className="max-w-md text-base text-[var(--chrome-muted)]">
            {t("login.description")}
          </p>
        </div>
        <p className="relative font-mono text-[11px] tracking-[0.12em] text-[var(--chrome-muted)] uppercase">
          Full-width · Monochrome · Role-aware
        </p>
      </section>

      <section className="relative flex min-h-dvh flex-col justify-center bg-[var(--surface-raised)] px-5 py-12 sm:px-8">
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))]">
          <AppearanceToggles />
        </div>
        <div className="mx-auto w-full max-w-sm space-y-8">
          <div className="space-y-2 lg:hidden">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-md bg-[var(--warning-soft)] text-[var(--warning-ink)]">
              <Bug className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
              {t("login.title")}
            </h1>
            <p className="text-sm text-[var(--muted)]">
              {t("login.description")}
            </p>
          </div>
          <div className="hidden space-y-1 lg:block">
            <p className="font-mono text-[11px] tracking-[0.14em] text-[var(--muted)] uppercase">
              Sign in
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
              {t("login.title")}
            </h2>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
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
              <p className="text-sm text-[var(--danger)]">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("login.signingIn") : t("login.submit")}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
