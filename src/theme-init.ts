import { normalizeTheme, resolveTheme } from "./theme";
import { colorKeys, parsePalette } from "./palette";

// Ran before the React root mounts; external module stays compatible with
// Tauri's script-src 'self' policy, with no inline-script exception.
let stored: unknown = null;
try {
  stored = localStorage.getItem("mate-theme");
} catch {
  // Use system appearance when browser storage is unavailable.
}
const resolved = resolveTheme(
  normalizeTheme(stored),
  window.matchMedia("(prefers-color-scheme: dark)").matches,
);
document.documentElement.dataset.theme = resolved;
try {
  const custom = localStorage.getItem("mate-palette");
  if (custom) {
    const palette = parsePalette(custom);
    for (const key of colorKeys)
      document.documentElement.style.setProperty(
        `--mate-${key}`,
        palette[resolved][key],
      );
  }
} catch {
  // Invalid local preferences leave the built-in palette intact.
}
