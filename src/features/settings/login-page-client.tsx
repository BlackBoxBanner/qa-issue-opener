"use client";

import { FormEvent, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppearanceToggles } from "@/components/appearance-toggles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/locale-provider";
import { homePathForRole } from "@/lib/home-path";

function safeCallbackUrl(raw: string | null): string {
  const fallback = homePathForRole("");
  if (!raw) return fallback;
  return raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")
    ? raw
    : fallback;
}

export default function LoginPage() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const destination = safeCallbackUrl(params.get("callbackUrl"));

  useEffect(() => {
    router.prefetch(destination);
  }, [destination, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });
      if (!res || res.error) {
        setLoading(false);
        setError(t("login.invalidCredentials"));
        return;
      }
      router.replace(destination);
    } catch {
      setLoading(false);
      setError(t("login.invalidCredentials"));
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--sidebar)] px-4 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mx-auto flex w-full max-w-sm items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-chip)] bg-[var(--primary)] text-[11px] font-semibold text-[var(--primary-fg)]"
          >
            R
          </span>
          <span className="text-[13px]">Relay</span>
        </div>
        <AppearanceToggles />
      </header>

      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-6">
          <div className="space-y-1">
            <h1 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--ink)]">
              {t("login.title")}
            </h1>
            <p className="text-[13px] leading-snug text-[var(--muted)]">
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
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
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
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
                required
              />
            </div>
            {error ? (
              <p
                id="login-error"
                role="alert"
                aria-live="polite"
                className="text-[13px] text-[var(--danger)]"
              >
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("login.signingIn") : t("login.submit")}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}