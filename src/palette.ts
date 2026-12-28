export const colorKeys = [
  "bg",
  "surface",
  "raised",
  "deep",
  "text",
  "muted",
  "line",
  "accent",
  "accent-ink",
  "accent-soft",
  "link",
  "info-soft",
  "danger",
  "danger-soft",
  "warning",
  "warning-soft",
  "success",
  "selection",
] as const;
export type ColorKey = (typeof colorKeys)[number];
export type Colors = Record<ColorKey, string>;
export type Palette = { version: 1; light: Colors; dark: Colors };
export const defaultPalette: Palette = {
  version: 1,
  light: {
    bg: "#faf7ee",
    surface: "#fffdf8",
    raised: "#eee9dd",
    deep: "#e9e3d5",
    text: "#242720",
    muted: "#62675c",
    line: "#d3d0c5",
    accent: "#246f48",
    "accent-ink": "#ffffff",
    "accent-soft": "#dcebd7",
    link: "#23668a",
    "info-soft": "#dbeaf0",
    danger: "#a83238",
    "danger-soft": "#f5dfe0",
    warning: "#805400",
    "warning-soft": "#f5e8bf",
    success: "#246f48",
    selection: "#d4e9cf",
  },
  dark: {
    bg: "#181a17",
    surface: "#20231e",
    raised: "#2b3028",
    deep: "#121510",
    text: "#f0efe7",
    muted: "#b1b6a9",
    line: "#434b40",
    accent: "#99d39b",
    "accent-ink": "#17251a",
    "accent-soft": "#2d442e",
    link: "#9acde6",
    "info-soft": "#293e45",
    danger: "#ffaaaa",
    "danger-soft": "#492b30",
    warning: "#edd180",
    "warning-soft": "#473e27",
    success: "#99d39b",
    selection: "#385541",
  },
};
function luminance(hex: string): number {
  const channels = [1, 3, 5].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  );
  const [r, g, b] = channels.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
function contrast(a: string, b: string): number {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function validatePalette(value: unknown): Palette {
  if (!value || typeof value !== "object") throw Error("Invalid palette");
  const p = value as Record<string, unknown>;
  if (p.version !== 1 || Object.keys(p).sort().join() !== "dark,light,version")
    throw Error("Unsupported palette format");
  for (const mode of ["light", "dark"] as const) {
    const colors = p[mode];
    if (!colors || typeof colors !== "object" || Array.isArray(colors))
      throw Error("Missing colors");
    const c = colors as Record<string, unknown>;
    if (Object.keys(c).sort().join() !== [...colorKeys].sort().join())
      throw Error("Incomplete palette");
    for (const key of colorKeys)
      if (typeof c[key] !== "string" || !/^#[0-9a-fA-F]{6}$/.test(c[key]))
        throw Error(`Invalid ${key} color`);
    if (
      contrast(c.text as string, c.bg as string) < 4.5 ||
      contrast(c.muted as string, c.bg as string) < 4.5 ||
      contrast(c["accent-ink"] as string, c.accent as string) < 4.5
    )
      throw Error(`${mode} palette needs readable text contrast`);
  }
  return value as Palette;
}
export function parsePalette(text: string): Palette {
  if (text.length > 16384) throw Error("Palette is too large");
  try {
    return validatePalette(JSON.parse(text));
  } catch (e) {
    throw Error(e instanceof Error ? e.message : "Invalid palette JSON");
  }
}
