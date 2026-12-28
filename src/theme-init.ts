import { normalizeTheme, resolveTheme } from "./theme";

// Ran before the React root mounts; external module stays compatible with
// Tauri's script-src 'self' policy, with no inline-script exception.
let stored: unknown = null;
try {
  stored = localStorage.getItem("mate-theme");
} catch {
  // Use system appearance when browser storage is unavailable.
}
document.documentElement.dataset.theme = resolveTheme(
  normalizeTheme(stored),
  window.matchMedia("(prefers-color-scheme: dark)").matches,
);
