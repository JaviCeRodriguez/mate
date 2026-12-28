import { useEffect, useLayoutEffect, useState } from "react";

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
    try {
      localStorage.setItem(storageKey, preference);
    } catch {
      // Appearance remains usable on origins without persistent storage.
    }
  }, [resolved, preference]);
  return { preference, resolved, setPreference };
}
