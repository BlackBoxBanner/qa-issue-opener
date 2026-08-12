"use client";

import { useEffect } from "react";
import type {
  DensityPreference,
  ThemePreference,
} from "@/lib/user-preferences";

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
  root.dataset.theme = resolveTheme(theme);
  root.dataset.density = density;
  root.style.colorScheme = root.dataset.theme;
}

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
