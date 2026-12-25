"use client";

import { useSession } from "next-auth/react";
import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import {
  applyAppearance,
  THEME_STORAGE_KEY,
  DENSITY_STORAGE_KEY,
} from "@/components/theme-sync";
import { Button } from "@/components/ui/button";
import { applyLocale, useLocale } from "@/i18n/locale-provider";
import type { AppLocale } from "@/i18n/locales";
import {
  type DensityPreference,
  type ThemePreference,
  THEME_VALUES,
} from "@/lib/user-preferences";
import { cn } from "@/lib/utils";
import { useSyncExternalStore } from "react";

function readTheme(): ThemePreference {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    if (t === "light" || t === "dark" || t === "system") return t;
  } catch {
    /* ignore */
  }
  return "system";
}

function subscribeAppearance(onStoreChange: () => void) {
  window.addEventListener("qa-appearance", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener("qa-appearance", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getThemeSnapshot(): ThemePreference {
  return readTheme();
}

function getServerThemeSnapshot(): ThemePreference {
  return "system";
}

function readDensity(): DensityPreference {
  try {
    const d = localStorage.getItem(DENSITY_STORAGE_KEY);
    if (d === "compact" || d === "comfortable") return d;
  } catch {
    /* ignore */
  }
  return "comfortable";
}

async function persistPreferences(
  patch: {
    theme?: ThemePreference;
    locale?: AppLocale;
  },
  onError?: (status?: number) => void,
) {
  try {
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: patch }),
    });
    if (!res.ok) {
      onError?.(res.status);
      return false;
    }
    return true;
  } catch {
    onError?.();
    return false;
  }
}

export function AppearanceToggles({
  className,
  size = "icon",
}: {
  className?: string;
  size?: "icon" | "sm";
}) {
  const { status } = useSession();
  const { locale, setLocale, t } = useLocale();
  const theme = useSyncExternalStore(
    subscribeAppearance,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  function cycleTheme() {
    const idx = THEME_VALUES.indexOf(theme);
    const next = THEME_VALUES[(idx + 1) % THEME_VALUES.length];
    applyAppearance(next, readDensity());
    if (status === "authenticated") {
      void persistPreferences({ theme: next }, (code) => {
        toast.error(
          code === 401
            ? t("errors.sessionOutOfDate")
            : t("errors.couldNotSavePreferences"),
        );
      });
    }
  }

  function toggleLocale() {
    const next: AppLocale = locale === "en" ? "th" : "en";
    applyLocale(next);
    setLocale(next);
    if (status === "authenticated") {
      void persistPreferences({ locale: next }, (code) => {
        toast.error(
          code === 401
            ? t("errors.sessionOutOfDate")
            : t("errors.couldNotSavePreferences"),
        );
      });
    }
  }

  const ThemeIcon =
    theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const themeLabel =
    theme === "dark"
      ? t("settings.themeDark")
      : theme === "light"
        ? t("settings.themeLight")
        : t("settings.themeSystem");

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button
        type="button"
        variant="ghost"
        size={size}
        onClick={cycleTheme}
        title={t("common.cycleTheme", { theme: themeLabel })}
        aria-label={t("common.cycleTheme", { theme: themeLabel })}
      >
        <ThemeIcon className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size={size}
        onClick={toggleLocale}
        title={t("common.switchLanguage", {
          locale: locale === "en" ? "ไทย" : "English",
        })}
        aria-label={t("common.switchLanguage", {
          locale: locale === "en" ? "ไทย" : "English",
        })}
        className={cn(size === "icon" && "min-w-9 px-1.5 font-semibold")}
      >
        {size === "sm" ? (
          <>
            <Languages className="h-4 w-4" aria-hidden="true" />
            <span>{locale === "en" ? "TH" : "EN"}</span>
          </>
        ) : (
          <span className="text-xs tracking-wide">
            {locale === "en" ? "TH" : "EN"}
          </span>
        )}
      </Button>
    </div>
  );
}
