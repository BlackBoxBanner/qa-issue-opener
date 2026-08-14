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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
    <div className="relative flex min-h-dvh items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--login-glow)_0%,var(--bg)_55%,var(--surface)_100%)] px-4 py-16">
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))]">
        <AppearanceToggles />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-fg)]">
            <Bug className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">{t("login.title")}</CardTitle>
          <CardDescription>{t("login.description")}</CardDescription>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>
    </div>
  );
}
