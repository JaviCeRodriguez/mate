import { useEffect, useLayoutEffect, useState } from "react";
import { colorKeys, parsePalette, type Palette } from "./palette";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";
const storageKey = "mate-theme";
const darkQuery = "(prefers-color-scheme: dark)";

export function normalizeTheme(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}
export function resolveTheme(
  preference: ThemePreference,
  darkSystem: boolean,
): ResolvedTheme {
  return preference === "system" ? (darkSystem ? "dark" : "light") : preference;
}
function readPreference(): ThemePreference {
  try {
    return normalizeTheme(localStorage.getItem(storageKey));
  } catch {
    return "system";
  }
}
export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(readPreference);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia(darkQuery).matches,
  );
  const [palette, setPalette] = useState<Palette | null>(() => {
    try {
      const stored = localStorage.getItem("mate-palette");
      return stored ? parsePalette(stored) : null;
    } catch {
      return null;
    }
  });
  const resolved = resolveTheme(preference, systemDark);
  useEffect(() => {
    const media = window.matchMedia(darkQuery);
    const change = () => setSystemDark(media.matches);
    media.addEventListener("change", change);
    change();
    return () => media.removeEventListener("change", change);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolved;
    for (const key of colorKeys) {
      const property = `--mate-${key}`;
      if (palette)
        document.documentElement.style.setProperty(
          property,
          palette[resolved][key],
        );
      else document.documentElement.style.removeProperty(property);
    }
    try {
      localStorage.setItem(storageKey, preference);
      if (palette)
        localStorage.setItem("mate-palette", JSON.stringify(palette));
      else localStorage.removeItem("mate-palette");
    } catch {
      // Appearance remains usable on origins without persistent storage.
    }
  }, [resolved, preference, palette]);
  return { preference, resolved, setPreference, palette, setPalette };
}
