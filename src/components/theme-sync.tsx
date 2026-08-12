"use client";

import { useEffect } from "react";
import type {
  DensityPreference,
  ThemePreference,
} from "@/lib/user-preferences";

export const THEME_STORAGE_KEY = "qa-theme";
export const DENSITY_STORAGE_KEY = "qa-density";

function resolveTheme(theme: ThemePreference): "light" | "dark" {
  if (theme === "light" || theme === "dark") return theme;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyAppearance(
  theme: ThemePreference,
  density: DensityPreference,
) {
  const root = document.documentElement;
  const resolved = resolveTheme(theme);
  root.dataset.theme = resolved;
  root.dataset.density = density;
  root.style.colorScheme = resolved;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    localStorage.setItem(DENSITY_STORAGE_KEY, density);
  } catch {
    /* private mode / blocked storage */
  }
  try {
    window.dispatchEvent(
      new CustomEvent("qa-appearance", { detail: { theme, density } }),
    );
  } catch {
    /* ignore */
  }
}

/** Inline bootstrap for root layout — keeps first paint aligned with preference. */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=localStorage.getItem("${DENSITY_STORAGE_KEY}")||"comfortable";var r=t==="dark"||t==="light"?t:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");var e=document.documentElement;e.dataset.theme=r;e.dataset.density=d;e.style.colorScheme=r;}catch(e){}})();`;

export function ThemeSync({
  theme,
  density,
}: {
  theme: ThemePreference;
  density: DensityPreference;
}) {
  useEffect(() => {
    applyAppearance(theme, density);

    if (theme !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyAppearance("system", density);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme, density]);

  return null;
}

/** Applies cached/system theme on public routes (e.g. login) without DB prefs. */
export function ThemeBootstrap() {
  useEffect(() => {
    try {
      const theme = (localStorage.getItem(THEME_STORAGE_KEY) ||
        "system") as ThemePreference;
      const density = (localStorage.getItem(DENSITY_STORAGE_KEY) ||
        "comfortable") as DensityPreference;
      applyAppearance(
        theme === "light" || theme === "dark" || theme === "system"
          ? theme
          : "system",
        density === "compact" || density === "comfortable"
          ? density
          : "comfortable",
      );
    } catch {
      applyAppearance("system", "comfortable");
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const theme = (localStorage.getItem(THEME_STORAGE_KEY) ||
        "system") as ThemePreference;
      const density = (localStorage.getItem(DENSITY_STORAGE_KEY) ||
        "comfortable") as DensityPreference;
      if (theme === "system" || !theme) {
        applyAppearance(
          "system",
          density === "compact" || density === "comfortable"
            ? density
            : "comfortable",
        );
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return null;
}
